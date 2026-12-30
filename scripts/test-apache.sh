#!/usr/bin/env bash
# 使用臨時憑證，容器僅在本機提供 HTTPS，測試結束一併清除。
set -euo pipefail
tmp=$(mktemp -d)
container=''
cleanup() {
  if [[ -n "$container" ]]; then docker rm -f "$container" >/dev/null || true; fi
  rm -rf "$tmp"
}
trap cleanup EXIT
cp -R dist "$tmp/site"
chmod -R a+rX "$tmp/site"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost \
  -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' \
  -keyout "$tmp/key.pem" -out "$tmp/cert.pem" 2>"$tmp/openssl.log" || { cat "$tmp/openssl.log"; exit 1; }
container=$(docker run -d -p "127.0.0.1:${PORT:-}:443" \
  -v "$tmp/site":/usr/local/apache2/htdocs:ro \
  -v "$tmp/cert.pem":/run/test-cert.pem:ro -v "$tmp/key.pem":/run/test-key.pem:ro \
  -v "$PWD/deploy/apache/httpd-test.conf":/usr/local/apache2/conf/httpd.conf:ro httpd:2.4)
address=$(docker port "$container" 443/tcp)
export APACHE_TEST_URL="https://$address"
export NODE_EXTRA_CA_CERTS="$tmp/cert.pem"
APACHE_TEST_SPKI=$(openssl x509 -in "$tmp/cert.pem" -pubkey -noout |
  openssl pkey -pubin -outform DER | openssl dgst -sha256 -binary | openssl base64 -A)
export APACHE_TEST_SPKI
curl --cacert "$tmp/cert.pem" --retry 5 --retry-connrefused -fsS -o /dev/null "$APACHE_TEST_URL/" ||
  { docker logs "$container"; exit 1; }
npx playwright test "$@"
