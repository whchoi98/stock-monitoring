# 메뉴 확장 설계 / More Menus (Design Spec)

- 작성 / Written: 2026-12-31
- 상태 / Status: 승인(자율 실행, 사용자 요청 "시장, 기사분석 외에 더 풍부하게 추가할 메뉴들 추가") / Approved (autonomous run)
- 선행 / Builds on: ADR-001 (터미널 디자인), ADR-003 (시장 워크벤치), ADR-004 (배치 시세)

## 1. 목표 / Goal

상단 메뉴가 시장과 기사 분석 두 개뿐이다. 실제 데이터가 있는 화면 다섯 개를 더한다. 데이터가 없는 기능(주문, 옵션 흐름, 감성 태그)은
만들지 않고, 사용자가 입력한 값은 브라우저에만 저장하며, 유료 AI 호출 경로는 늘리지 않는다.

The top bar has only two entries. Five screens backed by real data are added. Nothing without a data source is built, user
input stays in the browser, and no new paid AI path is opened.

## 2. 메뉴 / Menus

| 메뉴 | 경로 | 데이터 |
|---|---|---|
| 종목 찾기 | `/screener` | `GET /api/market/quotes` + `GET /api/market/metrics` (새 라우트) |
| 비교 | `/compare?s=AAPL,MSFT&period=1y` | 기존 `/api/stocks/{symbol}/chart` + 시세 + `metrics` |
| 글로벌 | `/global` | `GET /api/market/global` (새 라우트, 배치 요청 1건) |
| 캘린더 | `/calendar` | `metrics`의 실적 예정일 + `GET /api/market/calendar` (새 라우트) |
| 포트폴리오 | `/portfolio` | 브라우저 저장소 + 시세 + 원/달러 환율 |

## 3. 접근 방법 / Approaches

1. **`Quote`에 새 필드 추가**: 요청이 늘지 않는다. 대신 45초마다 DynamoDB에 쓰는 `quotes:{market}` 항목이 커지고, 느린 값과
   장애 이력이 있는 시세 경로가 섞인다.
2. **별도 키 `metrics:{market}` (선택)**: 화면을 열 때만 시장당 요청 1건을 10분에 한 번 보낸다. 실패해도 시세 표에 영향이 없다.
3. **종목별 상세 조회 200건**: 요청 수가 많아 제외한다.

Option 2 is chosen: one extra request per market every ten minutes, only while a screen needs it, isolated from the quote path.

## 4. 규칙 / Rules

- 52주 위치, 평균 대비 거래량, 이동평균 대비 값은 서버가 준 기준값과 **실시간 가격**으로 화면에서 계산한다. 시세 표와 숫자가 어긋나지 않게 하기 위해서다.
- 한국 종목은 Yahoo 배치가 PER과 PBR을 주지 않는다(100종목 중 0건). 그 조건과 열은 미국에서만 보인다. 결측은 조건에 맞지 않는 것으로 본다.
- 실적 예정일은 Yahoo의 추정일 수 있으므로 추정이면 "예상"으로 표시하고 시각은 보이지 않는다.
- 경제지표는 이름표가 있는 주요 지표를 기본으로 보이고, 전체를 고르면 나머지는 영어 원문으로 보인다.
- 비교 곡선은 시작일을 0%로 맞춘다. 두 시장의 휴장일이 다르므로 날짜의 합집합을 쓰고 값이 없는 날은 선을 잇는다.
- 포트폴리오의 원화 합계는 `KRW=X` 환율로 계산한다. 환율이 없으면 합치지 않고 통화별로 보인다.
- 배당수익률은 Yahoo가 마지막 배당을 연간으로 환산한 값이다. 특별배당 뒤에는 부풀려지므로 화면에 계산 방식을 적는다.
- 여러 날에 되풀이된 발표 일정은 첫 날짜 하나로 합치고 "예상"으로 표시한다.
- 비교 화면에서 종목을 빼도 남은 종목의 색은 바뀌지 않는다. 포트폴리오에서 삭제한 종목은 되돌릴 수 있다.
- Yahoo의 52주 등락률은 일별 이력과 최대 10%포인트 달라 쓰지 않는다.
- 보유 수량과 평균 단가는 `localStorage`에만 있고 어떤 API에도 보내지 않는다.

## 5. 제외 / Out of scope

주문, 세금과 수수료, 거래 내역, 기기 간 동기화, 알림 서버 발송, 유니버스 밖 종목.
