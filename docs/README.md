# Documentation / 문서 안내

Current implementation and verified deployment baseline: **v0.2.0, 2026-12-27**.
현행 구현과 배포 검증 기준은 **v0.2.0, 2026-12-27**이다.

| Topic / 주제 | Document / 문서 |
| --- | --- |
| Application features, setup and commands / 기능·설치·명령 | [Project README](../README.md) |
| Development environment, tests and deployment / 개발 환경·검증·배포 | [Onboarding](onboarding.md) |
| Runtime layers and data flow / 실행 계층·데이터 흐름 | [Architecture](architecture.md) |
| Endpoints, payloads, caching and SSE / API·캐시·스트림 규약 | [API reference](api-reference.md) |
| Implementation details by layer / 계층별 구현 상세 | [Reference index](reference/INDEX.md) |
| US200 + KR200 catalog and legacy aliases / 400기업 목록·기존 심볼 호환 | [Stock universe](reference/stock-universe.md) |
| Delivered quality changes and verification / 개선 내용·검증 결과 | [Quality upgrade](quality-upgrade-2026-09-13.md) |
| v0.2.0 production rollout / v0.2.0 운영 반영 | [Latest deployment](deployments/2026-12-27-v0.2.0.md) |
| US100 + KR100 production rollout / 200기업 운영 반영 | [Expansion deployment](deployments/2026-09-13-universe-100.md) |
| Router 7.18.3 production rollout / Router 7.18.3 운영 반영 | [Deployment record](deployments/2026-09-13-router7-quality-upgrade.md) |
| Missing quote data diagnosis / 시세 누락 진단 | [Quote cache runbook](runbooks/quotes-cache-poisoning.md) |

## Verified baseline / 검증 기준

- React 19, React Router **7.18.8**, strict TypeScript, Vite 8, Python 3.12 / FastAPI.
- **1334 automated tests** (2026-12-31): 568 backend, 730 frontend, 36 Chromium. Build, type checks and lint passed; npm audit reports 4 moderate findings in the PWA build tools ([details](reference/security.md)).
- Existing AWS `StockMonitoringStack` in `ap-northeast-2`: task revision 16, one healthy application task. The deployment record captures the observed state and image identity, not a promise about all future runs.
- The v0.2.0 rollout checked both markets, news sources, response headers and direct-ALB blocking in production. Live charts, AI SSE and mobile layout were last checked in September. Test fixtures and local logs are not application fallbacks.

React Router 7.18.8과 1334개 자동 테스트를 기준으로 현행 문서를 작성했다. 운영 기록은 당시 확인한 상태이며 이후 상태는 운영 API와 AWS에서 다시 확인한다. 브라우저 회귀 테스트의 스냅샷·모의 응답은 실제 시세의 대체 데이터로 배포하지 않는다.

## Decisions and history / 결정과 설계 이력

- [ADR-001](decisions/ADR-001-terminal-design-language.md): terminal design language and Korean price colors / 터미널 디자인·한국 등락색.
- [ADR-002](decisions/ADR-002-pwa-app-shell.md): app-shell-only PWA caching and explicit updates / 앱 셸 캐시·명시적 업데이트.
- [ADR-003](decisions/ADR-003-market-workbench-and-recoverable-reads.md): market workbench, recoverable reads and mobile access / 시장 탐색·복구 상태·모바일 접근.
- [ADR-004](decisions/ADR-004-expanded-universe-batch-quotes.md): 100 companies per market, batch quotes and legacy symbols / 시장별 100기업·배치 시세·기존 심볼 호환.
- [ADR-005](decisions/ADR-005-explicit-article-analysis.md): article analysis starts only on request / 기사 분석은 요청할 때만 시작.
- [ADR-006](decisions/ADR-006-exploration-menus.md): screener, comparison, global, calendar and portfolio on on-demand data / 필요할 때만 조회하는 탐색 메뉴 다섯 개.
- [ADR-007](decisions/ADR-007-static-assets-on-s3.md): static assets on S3, uploaded before tasks are replaced / 태스크 교체 전에 S3로 올리는 정적 파일.
- [ADR-008](decisions/ADR-008-200-companies-per-market.md): 200 companies per market, selection rules and one batch retry / 시장별 200기업, 선정 기준과 배치 재요청 한 번.
- [`superpowers/specs/`](superpowers/specs/) and [`superpowers/plans/`](superpowers/plans/) preserve dated requirements and implementation history. For current behavior use the active guides above; older plans can describe decisions subsequently superseded by ADR-003/ADR-004 and the deployment records.

과거 설계·계획의 당시 수치나 선택을 현재 상태로 덮어쓰지 않는다. 현행 동작은 상단 가이드와 코드, 변경 이유는 ADR, 실제 배포 결과는 `deployments/`에서 확인한다.
