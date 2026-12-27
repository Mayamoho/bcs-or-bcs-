#!/bin/sh
# Checks that a running system works from the outside.
# Use:  ./deploy/smoke-test.sh http://localhost:8080
set -eu
site=${1:?address of the site}
fail() { echo "FAIL: $1"; exit 1; }

curl -fsS "$site/" | grep -q "BCS or BCS" || fail "the first page"
curl -fsS "$site/api/v1/plans" | grep -q pro_month || fail "the API does not list the plans"
[ "$(curl -s -o /dev/null -w '%{http_code}' "$site/api/v1/me")" = 401 ] || fail "a private address is open"
echo "ok: pages, API and login check"

# With a load balancer, the answers must come from more than one copy of the API.
copies=$(for _ in 1 2 3 4 5 6 7 8 9 10; do curl -sI "$site/api/v1/plans" -X GET; done | tr -d '\r' | sed -n 's/^x-served-by: //Ip' | sort -u)
if [ -n "$copies" ]; then
  [ "$(echo "$copies" | wc -l)" -ge 2 ] || fail "only one copy answered: $copies"
  echo "ok: load balancing between" $copies
fi
