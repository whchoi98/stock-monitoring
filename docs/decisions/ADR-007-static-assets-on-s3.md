# ADR-007: Static assets are served from S3 and never deleted / 정적 파일은 S3에서 제공하고 지우지 않는다

- Date / 날짜: 2026-12-31
- Status / 상태: Accepted / 적용

## Context / 배경

The built SPA lived only inside the container image. A rolling deployment keeps the old and the new task in the target group together, about 45 seconds on 2026-12-31. A browser that got the new `index.html` could have its `/assets/*` request sent to the old task, which does not have that file. The access log of that deployment shows the old task answering 404 for the new entry script, CloudFront reused the 404 for a moment, and two screens stayed blank. The opposite also fails: a tab left open on an earlier version asks for a chunk that the new container no longer has, and more pages are loaded lazily since ADR-006.

빌드된 SPA는 컨테이너 이미지 안에만 있었다. 롤링 배포 동안에는 이전 태스크와 새 태스크가 함께 요청을 받으며 2026-12-31 배포에서는 약 45초였다. 새 `index.html`을 받은 브라우저의 `/assets/*` 요청이 그 파일이 없는 이전 태스크로 갈 수 있다. 그 배포의 접근 로그에는 이전 태스크가 새 진입 스크립트에 404로 답한 기록이 있고, CloudFront가 그 404를 잠시 재사용해 화면 두 개가 비었다. 반대 경우도 있다. 이전 버전을 열어 둔 탭은 새 컨테이너에 없는 청크를 요청하며, ADR-006 이후 지연 로딩하는 화면이 늘었다.

## Decision / 결정

1. CloudFront reads `/assets/*` from a private S3 bucket through an origin access control. Pages, the PWA files and `/api/*` still go to the container.
2. The upload finishes before ECS replaces tasks (`service` depends on `AssetUpload`), and it never deletes earlier files (`prune=False`).
3. The uploaded files are taken from the same Dockerfile stage (`web`) the image is built from, so the names in the HTML and in the bucket match.
4. An origin group falls back to the container when S3 answers 403, 404 or 5xx. A gap in the bucket is then no worse than before.
5. The fallback can hide a broken upload, so two checks look for it: synth stops when the directory has no `index-*.js` at its top, and `scripts/smoke.sh` requires the live assets to come from S3.

`/assets/*`는 CloudFront가 오리진 액세스 제어로 비공개 S3 버킷에서 읽는다. 페이지, PWA 파일, `/api/*`는 그대로 컨테이너로 간다. 업로드는 ECS가 태스크를 교체하기 전에 끝나고 이전 파일을 지우지 않는다. 올리는 파일은 이미지와 같은 Dockerfile 스테이지(`web`)에서 꺼내므로 HTML에 적힌 이름과 버킷의 이름이 같다. S3가 403, 404, 5xx로 답하면 오리진 그룹이 컨테이너로 넘기므로 버킷에 빠진 파일이 있어도 이전보다 나빠지지 않는다. 대체 오리진은 잘못된 업로드를 가릴 수 있어 두 곳에서 검사한다. 디렉터리 최상위에 `index-*.js`가 없으면 synth가 멈추고, `scripts/smoke.sh`는 운영 자산이 S3에서 오는지 확인한다.

## Alternatives / 검토한 대안

- **Load balancer stickiness**: the asset behaviour forwards no cookies and its answers are shared by the CDN cache, and open tabs would still fail. / 로드 밸런서 고정 세션은 자산 동작이 쿠키를 전달하지 않고 CDN 캐시를 함께 쓰므로 맞지 않는다. 열어 둔 탭 문제도 남는다.
- **Stopping the old task first**: no mixed versions, but the site is down during every deployment. / 이전 태스크를 먼저 멈추면 버전이 섞이지 않지만 배포할 때마다 서비스가 중단된다.
- **The whole SPA on S3**: `index.html` would switch before the API does, and the SPA fallback, cache headers and PWA rules in `main.py` would have to move to CloudFront. / SPA 전체를 옮기면 `index.html`이 API보다 먼저 바뀌고 `main.py`의 SPA fallback, 캐시 헤더, PWA 규칙을 CloudFront로 옮겨야 한다.
- **Expiring old files by age**: after a long gap between deployments it would delete the files in use. / 나이로 만료하면 오래 배포하지 않았을 때 사용 중인 파일이 지워진다.

## Consequences / 결과

- `cdk diff` and `cdk deploy` run a Docker build during synth. With a warm cache it takes seconds. / `cdk diff`와 `cdk deploy`는 synth 단계에서 Docker 빌드를 실행한다. 캐시가 있으면 몇 초 걸린다.
- Each changed build adds up to about 4.7 MB to the bucket. / 빌드가 바뀔 때마다 버킷이 최대 약 4.7MB 늘어난다.
- The stack gains a bucket, a CDK-managed upload Lambda with its role, and a log group. No network resource is added. / 스택에 버킷, CDK가 관리하는 업로드 Lambda와 역할, 로그 그룹이 추가된다. 네트워크 리소스는 늘지 않는다.
- The bucket outlives the stack (`Retain`). / 스택을 지워도 버킷은 남는다.
- Copies cached from the container before the switch stay at the edge for up to a year. They are identical, but `/assets/*` is invalidated once after the first deployment so that the smoke test sees S3. / 전환 전에 컨테이너에서 받아 캐시한 사본은 엣지에 최대 1년 남는다. 내용은 같지만 스모크 테스트가 S3 응답을 보도록 첫 배포 뒤 `/assets/*`를 한 번 무효화한다.
- API changes can still meet the other version for those seconds; panels show their retry notice. / API는 그 시간 동안 여전히 다른 버전과 만날 수 있고 패널이 재시도를 안내한다.

## Verification / 검증

`infra/tests/test_stack.py` checks the template without Docker or AWS: private bucket, no pruning, upload before the service, S3 first with the container as fallback, the custom domain and no network resources. CI runs it. After a deployment run `scripts/smoke.sh`.

`infra/tests/test_stack.py`가 Docker와 AWS 없이 템플릿을 검사한다. 비공개 버킷, 이전 파일 보존, 서비스보다 먼저 끝나는 업로드, S3 우선과 컨테이너 대체, 사용자 도메인, 네트워크 리소스 없음을 확인하며 CI에서도 실행한다. 배포 후에는 `scripts/smoke.sh`를 실행한다.
