#!/usr/bin/env bash
#
# stock-monitoring 배포 후 스모크 테스트 / Post-deploy smoke test for stock-monitoring.
#
# Usage: bash scripts/smoke.sh <ServiceURL> <AlbDNS>
#   e.g. bash scripts/smoke.sh https://stock.example.com stock-monitoring-alb-123.ap-northeast-2.elb.amazonaws.com
#
# 두 인자는 CDK 스택 Outputs의 ServiceURL / AlbDNS 다.
# Both arguments come from the CDK stack outputs: ServiceURL and AlbDNS.
#
# 사용자가 여는 도메인으로 실행한다. 2026-12-27 배포는 도메인 연결을 지웠지만 cloudfront.net 주소로만 점검해
# 나흘 동안 알지 못했다. 인증서나 별칭이 빠지면 첫 검사에서 curl이 실패한다.
# Run it against the domain people open. The 2026-12-27 deploy erased the domain, and checking only the
# cloudfront.net address hid that for four days. A missing certificate or alias fails curl in the first check.
#
# 검사 1~4는 CloudFront 경유 정상 동작을, 검사 5는 ALB 직접 접근이 막혔음을, 검사 6은 정적 파일이 S3에서 오는지 확인한다.
# Checks 1-4 assert the service works through CloudFront; check 5 asserts direct ALB access is
# blocked. "Blocked" means either a 403 from the listener default action (the request reached the
# ALB but carried no X-Origin-Verify header) or a connection timeout (the CloudFront prefix-list
# security group dropped the packet). Both are a pass. Check 6 asserts the static files come from S3.
#
# 검사 6은 대체 오리진이 가리는 실패를 찾는다: 업로드가 잘못돼도 컨테이너가 답해 화면은 정상으로 보이고,
# 다음 배포에서 빈 화면이 다시 생긴다 (ADR-007).
# Check 6 finds what the fallback origin hides: with a broken upload the container still answers, the screen looks
# fine, and the next deployment brings the blank screens back (ADR-007).
#
# 검사 3(시세 행 수)은 2026-08-04 장애의 증상을 배포 직후 잡기 위한 것이다: 빈 리스트가 "성공"으로
# 캐시되어 US 종목 테이블이 빈 화면이 됐고, 200 OK + 빈 배열이라 다른 어떤 검사도 걸러내지 못했다.
# Check 3 (quote row count) exists to catch the 2026-08-04 incident's symptom right after a deploy:
# an empty list cached as "success" blanked the US stock table, and being a 200 OK with an empty
# array, no other check would have caught it. See docs/runbooks/quotes-cache-poisoning.md.
set -euo pipefail

if [[ $# -lt 2 ]]; then
  echo "usage: $0 <ServiceURL> <AlbDNS>" >&2
  exit 2
fi

URL="${1%/}"   # https://stock.example.com (trailing slash 제거 / drop trailing slash)
ALB_DNS="$2"   # stock-monitoring-alb-xxxx.ap-northeast-2.elb.amazonaws.com

echo "== stock-monitoring smoke test =="
echo "   Service:    $URL"
echo "   ALB:        $ALB_DNS"
echo

echo "1) health:"
curl -fsS --max-time 30 "$URL/api/health" | python3 -m json.tool

echo "2) overview:"
curl -fsS --max-time 60 "$URL/api/market/overview" \
  | python3 -c "import json,sys;d=json.load(sys.stdin);print('   asOf:',d['asOf'],'marketOpen:',d['marketOpen'],'indices:',len(d['data']['indices']))"

echo "3) quotes (every listed company, no duplicates):"
for market in us kr; do
curl -fsS --max-time 60 "$URL/api/market/quotes?market=$market" \
  | python3 -c '
import json, math, sys
market = sys.argv[1]
payload = json.load(sys.stdin)
rows = payload["data"]
symbols = {row["symbol"] for row in rows}
currency = "USD" if market == "us" else "KRW"
expected = {"us": 200, "kr": 200}[market]
print("   market:", market, "rows:", len(rows), "asOf:", payload["asOf"])
if len(rows) != expected or len(symbols) != expected or not all(
    row["market"] == market and row["currency"] == currency
    and math.isfinite(row["price"]) and row["price"] > 0 for row in rows
):
    print(f"   FAIL: incomplete/invalid universe (expected {expected}) - see docs/runbooks/quotes-cache-poisoning.md", file=sys.stderr)
    sys.exit(1)
print("   sample:", rows[0]["symbol"], rows[0]["price"])
' "$market"
done

echo "4) SPA fallback (/stocks/005930.KS):"
spa_code="$(curl -fsS --max-time 30 "$URL/stocks/005930.KS" -o /dev/null -w '%{http_code}')"
echo "   HTTP $spa_code"
[[ "$spa_code" == "200" ]] || { echo "   FAIL: expected 200" >&2; exit 1; }

echo "5) ALB direct access blocked:"
# curl 이 타임아웃/연결 실패로 죽어도 스크립트를 끝내지 않는다 (차단 성공이므로).
# A curl timeout or connection failure must not abort the script - it is the pass case.
alb_code="$(curl -s --max-time 10 "http://${ALB_DNS}/api/health" -o /dev/null -w '%{http_code}' || true)"
case "$alb_code" in
  403)     echo "   HTTP 403 - OK (listener default action rejected the unverified request)" ;;
  000|"")  echo "   no response within 10s - OK (blocked by the CloudFront prefix-list SG)" ;;
  *)       echo "   FAIL: ALB answered HTTP $alb_code - direct access is NOT blocked" >&2; exit 1 ;;
esac

echo "6) static assets served from S3:"
page="$(curl -fsS --max-time 30 "$URL/")"
assets="$(grep -oE '/assets/[A-Za-z0-9_.-]+\.(js|css)' <<<"$page" | sort -u)"
[[ -n "$assets" ]] || { echo "   FAIL: index.html names no /assets/ file" >&2; exit 1; }
while read -r asset; do
  headers="$(curl -fsS --max-time 30 -D - -o /dev/null "$URL$asset" | tr -d '\r')"
  if ! grep -qi '^server: AmazonS3$' <<<"$headers"; then
    echo "   FAIL: $asset came from the container, not S3. Check the AssetUpload logs. If the bucket has the file," >&2
    echo "         the edge still holds an older copy: invalidate /assets/*" >&2
    exit 1
  fi
  echo "   $asset - OK"
done <<<"$assets"

echo
echo "== all smoke checks passed =="
