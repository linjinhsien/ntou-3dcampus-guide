#!/usr/bin/env bash
# 在 httpd:2.4 容器以 dist/ 驗證轉址與標頭（與 Cloudflare _redirects/_headers 同源）。
set -euo pipefail
PORT=${PORT:-8089}
NAME=ntou-apache-test
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" -p "$PORT":80 \
  -v "$PWD/dist":/usr/local/apache2/htdocs:ro \
  -v "$PWD/deploy/apache/httpd-test.conf":/usr/local/apache2/conf/httpd.conf:ro httpd:2.4 >/dev/null
trap 'docker rm -f "$NAME" >/dev/null 2>&1' EXIT
for i in $(seq 1 30); do curl -fs -o /dev/null "http://localhost:$PORT/" && break; sleep 1; done
fail=0
check() { # path expected_status expected_location
  out=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "http://localhost:$PORT$1")
  want="$2 ${3:+http://localhost:$PORT$3}"
  want="${want% }"; out="${out% }"
  if [ "$out" = "$want" ]; then echo "ok   $1 -> $out"; else echo "FAIL $1: got '$out' want '$want'"; fail=1; fi
}
check /index.html 301 "/?campus=keelung"
check /index2.html 301 "/?campus=matsu"
check "/index2.html?pos=60" 301 "/?campus=matsu&pos=60"
check /index_zh.html 301 "/?lang=zh"
check /index_en.html 301 "/?lang=en"
check /Build/ntou.data.unityweb 301 /
check /Build2/x.wasm 301 /
check /TemplateData/style.css 301 /
check / 200 ""
check /no/such/legacy/page 404 ""
body=$(curl -s "http://localhost:$PORT/no/such/legacy/page")
echo "$body" | grep -q 'location.replace' && echo "ok   404 頁導回首頁" || { echo "FAIL 404 頁"; fail=1; }
hdr=$(curl -sI "http://localhost:$PORT/")
for h in Content-Security-Policy Strict-Transport-Security; do
  echo "$hdr" | grep -qi "^$h:" && echo "ok   header $h" || { echo "FAIL header $h"; fail=1; }
done
echo "$hdr" | grep -qi 'upgrade-insecure-requests' || { echo "FAIL CSP 缺 upgrade-insecure-requests"; fail=1; }
exit $fail
