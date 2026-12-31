# ADR-008: 200 companies per market / 시장별 200기업

- Date / 날짜: 2026-12-31
- Status / 상태: Accepted / 적용. Extends / 확장: [ADR-004](ADR-004-expanded-universe-batch-quotes.md)

## Context / 배경

The user asked for 200 companies per market instead of about 100. One Yahoo batch still covers a market: 200 of 200 symbols came back in 0.40 seconds (US) and 0.31 seconds (KR) on 2026-12-31. The fallback does not scale with it. Serial history takes 0.46 seconds per symbol, so the 20-second budget buys about 43 of 200 symbols, below the 60% floor. When the batch fails, the fallback alone can no longer produce an acceptable result. The same day the running task logged three `HTTP Error 401` answers in three minutes on a batch request for the global board.

사용자가 시장별 종목을 약 100개에서 200개로 늘려 달라고 요청했다. Yahoo 배치 한 번으로 시장 하나를 받는 방식은 그대로 쓸 수 있다. 2026-12-31에 200개 모두를 미국 0.40초, 한국 0.31초에 받았다. 폴백은 그렇지 않다. 순차 history는 종목당 0.46초가 걸려 20초 예산으로 200개 중 약 43개만 받으므로 60% 하한에 못 미친다. 배치가 실패하면 폴백만으로는 쓸 수 있는 결과를 만들지 못한다. 같은 날 운영 태스크의 글로벌 화면 배치 요청에는 3분 동안 `HTTP Error 401`이 세 번 기록됐다.

## Decision / 결정

1. The list stays fixed and curated. Existing companies keep their order; the additions are the largest companies by market cap on 2026-12-31 that were not yet listed.
2. US additions exclude second share classes, depositary receipts, partnership units and companies that report in a currency other than USD. For those Yahoo divides a dollar price by a book value in another currency (P/B 65 for TSMC, 1,163 for ASML), and the screener and the comparison would show that number.
3. KR additions exclude preferred shares, SPACs and stocks that are halted, in liquidation trading or under administrative designation.
4. When the batch fails outright it is asked once more after a jittered backoff, inside the same 20-second budget. The serial fallback only fills gaps. The 60% floor and the stale fallback do not change.
5. The comparison themes are data in the frontend (`compareThemes.ts`). A test reads `config.py`, so a theme cannot name a company that is not in the list.

목록은 계속 고정된 선정 목록이다. 기존 기업의 순서를 유지하고 2026-12-31 기준으로 목록에 없던 기업을 시가총액이 큰 순서로 추가한다. 미국은 두 번째 주식 종류, 예탁증서, 파트너십 지분, 달러가 아닌 통화로 보고하는 회사를 제외한다. Yahoo가 달러 가격을 다른 통화의 장부가로 나눈 값(PBR TSMC 65, ASML 1,163)이 종목 찾기와 비교 화면에 그대로 나오기 때문이다. 한국은 우선주, SPAC, 거래정지, 정리매매, 관리종목을 제외한다. 배치가 통째로 실패하면 같은 20초 예산 안에서 한 번 더 요청하고 순차 폴백은 빠진 종목만 채운다. 60% 하한과 stale 폴백은 바꾸지 않는다. 비교 테마는 프런트엔드의 데이터(`compareThemes.ts`)이며 테스트가 `config.py`를 읽어 목록에 없는 기업을 막는다.

## Alternatives / 검토한 대안

- **A live top-200 ranking**: the list would change under watchlists, alerts and holdings, and cache keys would no longer be a fixed set. / 실시간 상위 200개로 하면 관심 종목, 알림, 보유 종목의 대상이 바뀌고 캐시 키가 고정되지 않는다.
- **A longer budget or parallel history**: the first pushes a cold overview towards CloudFront's 60-second limit, the second caused the August outage. / 예산을 늘리면 콜드 overview가 CloudFront의 60초 제한에 가까워지고 history 병렬 조회는 8월 장애의 원인이었다.
- **Depositary receipts with P/B hidden**: every screen that shows a multiple would need the exception. / 예탁증서를 넣고 PBR만 숨기면 배수를 보여 주는 모든 화면에 예외가 필요하다.

## Consequences / 결과

- TSMC, ASML, Novartis and Toyota are not in the list. / TSMC, ASML, 노바티스, 도요타는 목록에 없다.
- A market's quotes grow from about 25KB to 53KB before gzip. DynamoDB writes at most double: the seven days before the change used 320,632 write units, about $0.9 a month at $0.68 per million, so the total stays under $2. / 시장 하나의 시세 응답은 압축 전 약 25KB에서 53KB로 커진다. DynamoDB 쓰기는 많아야 두 배다. 변경 전 7일 동안 320,632 단위를 썼고 백만 단위당 0.68달러로 월 약 0.9달러이므로 2달러를 넘지 않는다.
- The market map is 560px high instead of 360px. On a 390px phone many small Korean tiles stay too small to name, because Samsung Electronics and SK hynix take more than half of the area; the table below lists every value. / 시장 지도의 높이는 360px에서 560px이 됐다. 폭 390px 휴대폰에서는 삼성전자와 SK하이닉스가 면적의 절반을 넘어 이름을 쓸 수 없는 작은 한국 종목 칸이 많다. 모든 값은 아래 표에 있다.
- Listings change. Before the next revision recheck the official directories and masters as described in the [stock universe](../reference/stock-universe.md). / 다음에 목록을 바꿀 때는 [종목 목록](../reference/stock-universe.md)의 절차로 공식 자료를 다시 확인한다.
