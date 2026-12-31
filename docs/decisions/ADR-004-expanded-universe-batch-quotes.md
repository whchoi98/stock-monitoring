# ADR-004: 100 companies per market with batch quotes / 시장별 100기업과 배치 시세

- Date / 날짜: 2026-09-13
- Status / 상태: Accepted / 적용. The company count and the batch retry are updated by / 기업 수와 배치 재요청은 [ADR-008](ADR-008-200-companies-per-market.md)이 갱신

## Context / 배경

The configured universe grows from US 50 + KR 50 to **US 100 + KR 100**. These are curated major companies, not a live market-cap ranking. Appending symbols to the old serial history loop would make full coverage unreliable under the existing 20-second quote budget. Raising the deadline would also pressure the cold overview's 60-second origin timeout. The August quote outage demonstrated that concurrent history-download bursts are unsuitable for this provider.

고정 유니버스를 **미국 100 + 한국 100**으로 확장한다. 주요 기업을 선정한 목록이며 실시간 시가총액 순위는 아니다. 기존 순차 history 조회에 종목만 추가하면 20초 예산 내 전체 수집이 어려워지고, 예산을 늘리면 콜드 overview의 60초 오리진 제한을 압박한다. 과거 시세 장애를 일으킨 history 병렬 버스트도 사용하지 않는다.

## Decision / 결정

1. Send one HTTP request per market to Yahoo's `/v7/finance/quote`, using the authenticated `YfData` session already used by yfinance's quote scraper. Pin yfinance to the verified **1.5.2** adapter version.
2. Accept only requested symbols with finite positive current/previous prices and the expected currency. Compute change from those prices; invalid optional volume/cap fields become zero/null. Keep configured ordering.
3. Use serial history only for missing symbols, followed by at most one missing-only retry. The batch and fallback share `min(0.9 × symbols, 20)` seconds for issuing requests. Keep the 60% acceptance floor and stale-cache fallback; partial coverage remains degraded.
4. Reuse market caps returned by the batch. Remember each cap independently for 10 minutes in L1 (at most 200 keys), including unavailable results. Supplementary lookups run only for uncached missing caps; other symbols cannot renew their expiry. No additional DynamoDB writes are introduced.
5. Preserve the fixed cache keys, response envelope, 45/120/600-second scheduling, single application worker, browser-only user state and app-shell-only PWA cache.
6. Correct five historic Korean exchange suffixes through an explicit alias map before backend key construction and frontend state use. Existing URLs, watchlists and pending/fired alerts retain their identity and behavior.

시장당 한 번의 HTTP 배치로 시세·시총을 읽고, 누락 종목만 같은 예산 안에서 순차 보완한다. 가격·통화·심볼을 검증하고 부분 응답·실패의 로그와 기존 캐시 보호 규칙을 유지한다. 배치 시총은 종목별 10분 L1 캐시로 보존하고 캐시에 없는 누락분만 보완한다. 종목별 만료를 유지하고 DynamoDB 쓰기는 늘리지 않는다. 잘못된 한국 거래소 접미사 5개는 명시적 별칭으로 교정해 기존 URL·관심 종목·알림을 이어간다.

## Consequences and verification / 결과와 검증

- Healthy market refreshes require two quote HTTP requests for 200 companies, plus the unchanged indices/indicators work. Metadata and coverage are still configuration-driven.
- `YfData` is an internal library adapter and Yahoo can change its endpoint. Adapter/schema failures are logged and use the existing bounded history/stale fallback. Dependency upgrades must rerun the batch contract and live coverage checks.
- Request deadlines stop new requests; they do not cancel an in-flight request. yfinance's cookie/crumb refresh can exceed the supplied quote timeout, as documented in `market_data.py`.
- Regression coverage includes order, currencies, optional caps, malformed rows, missing-only fallback, shared deadlines, unavailable batches, stale protection, aliases and 100-row browser interactions.

정상 경로는 두 시장 200기업에 시세 HTTP 요청 2건을 사용한다. 내부 어댑터·상류 엔드포인트 변경은 로그와 제한된 폴백으로 처리하며 의존성 업데이트 때 계약·실측 검증을 반복한다. 데드라인은 새 요청 발행을 중단하는 기준으로, 진행 중 요청이나 쿠키 갱신을 강제 종료하지 않는다.

## References / 참조

- [Stock universe / 종목 목록](../reference/stock-universe.md)
- [Data layer / 데이터 계층](../reference/data.md)
- [yfinance quote scraper](https://github.com/ranaroussi/yfinance/blob/1.5.2/yfinance/scrapers/quote.py)
- [yfinance authenticated data adapter](https://github.com/ranaroussi/yfinance/blob/1.5.2/yfinance/data.py)
