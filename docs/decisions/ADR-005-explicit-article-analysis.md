# ADR-005: Article analysis runs only when the reader asks for it / 기사 분석은 사용자가 요청할 때만 실행한다

- Date / 날짜: 2026-12-27
- Status / 상태: Accepted / 적용

## Context / 배경

`/articles?url=...` started a paid Bedrock analysis as soon as the page loaded, and the site served no `robots.txt`. Production logs for three days showed 1,501 document requests to `/articles` and 1,548 `POST /api/ai/articles`. A click inside the app is a client-side navigation and creates no document request, so almost every paid call came from an address opened directly. 1,440 of those streams ended because the client left before the result. Over 14 days there were 5,731 such streams for 3,750 distinct articles, in bursts of up to about 700 a day. The pattern looks like a crawler following news links, but there are no viewer logs to confirm who sent the requests. The per-IP limit (3 per minute) never fired.

`/articles?url=...`는 페이지가 열리는 즉시 유료 Bedrock 분석을 시작했고 사이트에는 `robots.txt`가 없었다. 3일간의 운영 로그에서 `/articles` 문서 요청은 1,501건, `POST /api/ai/articles`는 1,548건이었다. 앱 안에서 누른 이동은 문서 요청을 만들지 않으므로 유료 호출 대부분이 주소를 직접 연 접속에서 나왔다. 그중 1,440건은 결과가 나오기 전에 클라이언트가 떠나며 끝났다. 14일 동안에는 기사 3,750개에서 같은 종료가 5,731건 있었고 많은 날은 하루 약 700건이었다. 뉴스 링크를 따라다니는 크롤러로 추정하지만 접속자 로그가 없어 확인하지는 못했다. IP별 제한(분당 3회)은 한 번도 걸리지 않았다.

## Decision / 결정

1. A navigation carries the request as router `state` (`RUN_ANALYSIS` in `frontend/src/lib/articleLink.ts`). News links and the article form set it, and the analysis starts at once as before.
2. An address opened without that state shows the title, the source link and an "AI 분석 시작" button. The streaming hook is not mounted until the button is pressed. The button only adds the state to the same address, so one code path starts the paid call.
3. News links carry `rel="nofollow"`, and `frontend/public/robots.txt` disallows `/articles` and `/api/`.

분석 요청을 라우터 `state`로 전달한다. 뉴스 링크와 입력 화면은 이 표식을 붙이므로 이전처럼 바로 시작한다. 표식 없이 열린 주소는 제목, 원문 링크, "AI 분석 시작" 버튼을 보여주고 버튼을 누르기 전에는 스트리밍 훅을 만들지 않는다. 버튼은 같은 주소에 표식만 붙이므로 유료 호출을 시작하는 경로는 하나다. 뉴스 링크에는 `rel="nofollow"`를 붙이고 `robots.txt`에서 `/articles`와 `/api/`를 제외한다.

## Alternatives / 검토한 대안

- **`robots.txt` only**: it depends on the client honouring it, and the traffic is unidentified. / `robots.txt`만 추가하면 상대가 지키는지에 달려 있고 이 접속의 주체는 확인되지 않았다.
- **A daily server-side cap**: it bounds the bill, but a burst would also shut out real readers. It can still be added if direct API calls appear. / 서버 일일 상한은 비용을 막지만 접속이 몰리면 실제 사용자도 막힌다. API 직접 호출이 나타나면 추가할 수 있다.
- **A query parameter such as `run=1`**: a crawler that collects links would carry it along. / 쿼리 파라미터는 링크를 수집하는 크롤러가 그대로 가져간다.

## Consequences / 결과

- A shared link, a new-tab click and a bookmark need one extra click. / 공유 링크, 새 탭으로 연 링크, 북마크는 한 번 더 눌러야 한다.
- A refresh keeps `history.state` and runs again; within six hours the result cache answers it. / 새로고침은 `history.state`가 남아 다시 실행되며 6시간 안에는 결과 캐시가 응답한다.
- The API is unchanged. A client calling `POST /api/ai/articles` directly is still bounded only by the rate limit, the cache and the concurrency cap. / API는 그대로다. 직접 호출은 기존처럼 레이트리밋, 캐시, 동시 실행 상한으로만 제한된다.

## Verification / 검증

`ArticleAnalysis.test.tsx` checks that a direct entry never calls the hook before the click. The browser test "a directly opened article link waits..." counts AI requests: 0 on load, 1 after the click. After a deployment, compare `POST /api/ai/articles` and `ai_stream_leader_gone` in the application log with the numbers above.

단위 테스트는 직접 접속에서 버튼을 누르기 전에 훅이 호출되지 않는지, 브라우저 테스트는 AI 요청 수가 접속 시 0건이고 버튼을 누른 뒤 1건인지 확인한다. 배포 후에는 애플리케이션 로그의 `POST /api/ai/articles`와 `ai_stream_leader_gone` 건수를 위 수치와 비교한다.
