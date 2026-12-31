# ADR-006: Exploration menus read slow data on demand / 탐색 메뉴는 느린 데이터를 필요할 때만 읽는다

- Date / 날짜: 2026-12-31
- Status / 상태: Accepted / 적용

## Context / 배경

The top bar had two entries, the market workspace and article analysis. The Yahoo batch that feeds the quote table already carries the 52-week range, moving averages, average volume, dividend, analyst rating and earnings date for all 200 stocks, and none of it was used. Requests for more screens usually bring features without a data source (order flow, option flow, sentiment), and ADR-001 forbids panels without real data.

상단 메뉴는 시장과 기사 분석 두 개뿐이었다. 시세 표가 쓰는 Yahoo 배치 응답에는 200종목의 52주 범위, 이동평균, 평균 거래량, 배당, 애널리스트 의견, 실적 예정일이 이미 들어 있지만 쓰지 않고 있었다. 화면을 늘리다 보면 데이터가 없는 기능(주문 흐름, 옵션, 감성 분석)이 섞이기 쉬운데 ADR-001은 데이터 없는 패널을 금지한다.

## Decision / 결정

1. Five screens are added, each backed by real data: `/screener`, `/compare`, `/global`, `/calendar` and `/portfolio`.
2. The new values live under their own cache keys: `metrics:{market}` (10 minutes), `global` (2 minutes) and `calendar:economic` (1 hour). The scheduler does not pre-warm them. They are fetched only while a screen asks, so the TTL is the freshness.
3. Anything relative to the price (position in the 52-week range, volume multiple, trend) is computed in the browser from the live quote, so the screener and the quote table never disagree. An asset that is also on the market strip takes the strip's value.
4. Holdings live only in `localStorage`. No API receives them.
5. None of the five screens calls the AI.
6. What the source does not give is stated on screen, never filled in: Korean stocks have no PER in the batch, so that preset and column exist for the US only. An unconfirmed date reads "예상". A dividend yield says that it annualises the last payment.

실제 데이터가 있는 화면 다섯 개(`/screener`, `/compare`, `/global`, `/calendar`, `/portfolio`)를 추가한다. 새 값은 별도 캐시 키 `metrics:{market}`(10분), `global`(2분), `calendar:economic`(1시간)에 둔다. 스케줄러가 미리 갱신하지 않고 화면이 요청할 때만 조회하므로 TTL이 곧 신선도다. 52주 위치, 거래량 배율, 추세처럼 가격과 비교하는 값은 실시간 시세로 브라우저에서 계산해 시세 표와 어긋나지 않게 한다. 상단 스트립에도 있는 자산은 스트립의 값을 쓴다. 보유 종목은 `localStorage`에만 두고 어떤 API에도 보내지 않으며 다섯 화면 모두 AI를 호출하지 않는다. 데이터 출처가 주지 않는 값은 채우지 않고 화면에 밝힌다. 한국 종목은 배치에 PER이 없어 그 조건과 열을 미국에만 두고, 확정되지 않은 날짜는 "예상"으로 표시하며, 배당수익률은 마지막 배당을 환산한 값이라고 적는다.

## Alternatives / 검토한 대안

- **New fields on `Quote`**: no extra request, but the item written to DynamoDB every 45 seconds grows, and slow values join the path that has already caused an outage. / `Quote`에 필드를 추가하면 요청은 늘지 않는다. 대신 45초마다 DynamoDB에 쓰는 항목이 커지고 장애 이력이 있는 시세 경로에 느린 값이 섞인다.
- **One detail request per stock**: 200 requests to open one screen. / 종목별 상세 조회는 화면 하나를 여는 데 200건이 필요하다.
- **Pre-warming in the scheduler**: constant traffic for screens that may not be open. / 스케줄러 선제 갱신은 열리지 않은 화면 때문에 계속 요청을 보낸다.
- **`yf.Calendars`**: it has no country filter and returns the whole world, about 930 events a fortnight. The same endpoint is queried directly for the US and Korea. / `yf.Calendars`는 국가 조건이 없어 2주에 약 930건을 받는다. 같은 엔드포인트에 미국과 한국 조건을 넣어 직접 조회한다.
- **Portfolio on the server**: it needs accounts and a database of personal data. / 포트폴리오를 서버에 두려면 계정과 개인 데이터 저장소가 필요하다.

## Consequences / 결과

- The first visitor after a TTL waits for one upstream request; the L2 value covers an upstream failure as with every other key. / TTL이 지난 뒤 첫 방문자는 외부 조회 한 번을 기다린다. 조회가 실패하면 다른 키와 같이 L2의 이전 값을 쓴다.
- Yahoo annualises the last dividend. After a special dividend the yield is overstated: on 2026-12-31 Samsung Electronics read 10.45% against 3.36% actually paid over a year. The batch has no trailing figure for Korean stocks. / Yahoo는 마지막 배당을 연간으로 환산한다. 특별배당 뒤에는 수익률이 부풀려진다. 2026-12-31 삼성전자는 10.45%로 나왔고 지난 1년 동안 실제로 지급한 배당으로는 3.36%였다. 한국 종목의 지난 1년 배당은 배치 응답에 없다.
- Holdings do not follow the user to another browser. / 보유 종목은 다른 브라우저로 옮겨지지 않는다.
- The portfolio converts dollars at today's rate and leaves currency gains since the purchase out of the profit. / 포트폴리오는 달러를 현재 환율로 환산하고 매수 이후의 환율 손익은 계산하지 않는다.
- Yahoo has left the consensus of economic releases empty so far, so the column appears only when a value arrives. / 경제지표의 예상치는 지금까지 Yahoo가 비워 두고 있어 값이 있을 때만 열을 만든다.

## Verification / 검증

Backend tests cover each service and route offline. `e2e/menus.spec.ts` opens every menu at 1440, 820 and 390px, checks that nothing overflows, that no AI request leaves the browser and that holdings never appear in a request. After a deployment, open `/api/market/metrics?market=us`, `/api/market/global` and `/api/market/calendar` and check that `/api/health` still reports yahoo `ok`.

백엔드 테스트가 서비스와 라우트를 네트워크 없이 검증한다. `e2e/menus.spec.ts`는 1440, 820, 390px에서 모든 메뉴를 열어 가로 넘침이 없는지, AI 요청이 0건인지, 보유 종목이 요청에 들어가지 않는지 확인한다. 배포 후에는 새 API 세 개의 응답과 `/api/health`의 yahoo 상태를 확인한다.
