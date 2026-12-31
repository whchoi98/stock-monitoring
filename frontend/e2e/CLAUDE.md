# Browser verification / 브라우저 검증

- `npm run test:e2e` builds the production app and launches the dedicated port 4317 server from `playwright.config.ts` (set `E2E_PORT` when an OTLP collector holds 4317). Never reuse an arbitrary running preview server. / 전용 서버를 사용한다.
- `fixtures.ts` intercepts only URL paths beginning with `/api/`. Do not match source-module paths such as `/src/api/`. / API 경로만 가로챈다.
- `fixtures/market.json` contains 200 US + 200 KR captured quotes: rows 1–100 of each market are from 2026-09-13, the rest from 2026-12-31. `ANT`'s chart is cut to 29 days. Symbol/period variants and AI responses are controlled fixtures, not live financial evidence. / 400종목 캡처(시장별 1–100번은 2026-09-13, 나머지는 2026-12-31 응답이고 `ANT` 차트는 29일)와 파생 응답·AI는 브라우저 검증용 데이터다.
- Browser tests must not call Yahoo, Bedrock or other production APIs. Live deployment checks are recorded separately under `docs/deployments/`. / 운영 호출과 회귀 테스트를 분리한다.
- Keep coverage for URL scopes, filtering/export, local preferences, failures/offline recovery, IME, chart controls, article input and mobile full-column access. / 기존 검증 흐름을 유지한다.
- Assert every listed row (`LISTED`) and one more CSV line per market, access to the last added company, and legacy Korean bookmark/watchlist/alert compatibility without duplicate firing. / 시장별 전 종목 행(`LISTED`)과 머리글을 더한 CSV 줄 수, 신규 종목 접근, 기존 관심·알림 보존을 확인한다.
- `menus.spec.ts` covers the exploration menus with `fixtures/insights.json`, a live snapshot of 2026-12-31 whose dates `fixtures.ts` shifts to the pinned clock. It also asserts that no menu calls the AI and that holdings never leave the browser. / 탐색 메뉴 검증. 스냅샷 날짜는 고정 시계에 맞춰 옮긴다.
- API responses and UI clocks are controlled so the tests remain repeatable. Wait for observable UI state and resize completion instead of arbitrary sleeps. / 관측 가능한 상태를 기다린다.
- `test-results/` and `playwright-report/` are ignored locally and retained by CI; they do not belong in the production image. / 검증 산출물을 배포 이미지에 포함하지 않는다.
