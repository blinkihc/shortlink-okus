#!/usr/bin/env bash
# Uji pasang terisolasi F1: server lokal + SQLite sementara + dua akun fiktif.
# Tidak menyentuh produksi. Jalankan dari akar repo: bash server/f1-smoke.sh
set -u
ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT" || exit 1

PORT=${PORT:-8791}
BASE="http://localhost:$PORT"
ORIGIN="$BASE"
TMP=$(mktemp -d "${TMPDIR:-/var/tmp}/osela-f1.XXXXXX") || exit 1
DB="$TMP/f1.sqlite"
LOG="$TMP/server.log"
PW_A=$(openssl rand -hex 12)
PW_B=$(openssl rand -hex 12)
PIN=$(printf '%04d' $((RANDOM % 10000)))
BAD_PIN=$(printf '%04d' $(((10#$PIN + 1) % 10000)))
PASS=0; FAIL=0; NOTE=0

say() { printf '%s\n' "$*"; }
check() {
  if [ "$2" = "$3" ]; then PASS=$((PASS+1)); say "PASS $1 ($3)";
  else FAIL=$((FAIL+1)); say "FAIL $1 harap=$2 dapat=$3"; fi
}
note() { NOTE=$((NOTE+1)); say "NOTE $1"; }

[ -f dist/index.html ] || { say "FAIL dist/index.html belum ada; jalankan bun run build"; exit 1; }

PORT="$PORT" APP_ORIGIN="$ORIGIN" VITE_APP_DOMAIN=osela.id NODE_ENV=development \
DATABASE_PATH="$DB" JWT_SECRET=$(openssl rand -hex 32) \
/var/tmp/opencode/bin/bun server/index.ts > "$LOG" 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null; wait $SRV 2>/dev/null; rm -rf "$TMP"' EXIT

code=000
for _ in $(seq 1 50); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/health" || true)
  [ "$code" = "200" ] && break
  sleep 0.2
done
check "health sebelum" 200 "$code"
say "HEAD=$(git rev-parse HEAD 2>/dev/null || echo tanpa-git)"
say "BUILD_JS=$(sha256sum dist/assets/index-*.js | cut -d' ' -f1)"

A="$TMP/a.jar"
reg=$(curl -s -c "$A" -H "Origin: $ORIGIN" -H 'Content-Type: application/json' \
  -d "{\"email\":\"a@f1.invalid\",\"password\":\"$PW_A\",\"name\":\"Akun A\"}" \
  -w '\n%{http_code}' "$BASE/api/auth/register")
check "daftar A" 201 "$(printf '%s' "$reg" | tail -1)"
check "sesi A" 200 "$(curl -s -b "$A" -o /dev/null -w '%{http_code}' "$BASE/api/auth/me")"

mk=$(curl -s -b "$A" -H "Origin: $ORIGIN" -H 'Content-Type: application/json' \
  -d '{"originalUrl":"https://tujuan.invalid/a","shortSlug":"f1a"}' -w '\n%{http_code}' "$BASE/api/links")
check "buat tautan A" 201 "$(printf '%s' "$mk" | tail -1)"
check "alihkan f1a" 'https://tujuan.invalid/a|302' \
  "$(curl -s -o /dev/null -w '%{redirect_url}|%{http_code}' -A 'Mozilla/5.0 (Linux; Android 14)' "$BASE/f1a")"
ev1=$(curl -s -b "$A" "$BASE/api/events")
check "satu kejadian klik A" 1 "$(printf '%s' "$ev1" | grep -o '"id":"evt-' | wc -l)"

qk=$(curl -s -b "$A" -H "Origin: $ORIGIN" -H 'Content-Type: application/json' \
  -d "{\"originalUrl\":\"https://tujuan.invalid/qr\",\"shortSlug\":\"f1aqr\",\"pinCode\":\"$PIN\"}" \
  -w '\n%{http_code}' "$BASE/api/links")
check "buat QR ber-PIN A" 201 "$(printf '%s' "$qk" | tail -1)"
QID=$(printf '%s' "$qk" | head -1 | grep -o '"id":"link-[^"]*"' | head -1 | cut -d'"' -f4)

curl -s -o "$TMP/pin.html" "$BASE/qr/f1aqr"
if grep -q 'PIN' "$TMP/pin.html"; then PASS=$((PASS+1)); say "PASS halaman PIN memuat formulir";
else FAIL=$((FAIL+1)); say "FAIL halaman PIN tanpa formulir"; fi
check "PIN salah ditolak" 401 "$(curl -s -o /dev/null -w '%{http_code}' -X POST -d "pin=$BAD_PIN" "$BASE/f1aqr/verify")"
check "PIN benar dialihkan" 'https://tujuan.invalid/qr|302' \
  "$(curl -s -o /dev/null -w '%{redirect_url}|%{http_code}' -X POST -d "pin=$PIN" "$BASE/f1aqr/verify")"
ev2=$(curl -s -b "$A" "$BASE/api/events")
note "kejadian untuk satu alur QR/PIN = $(printf '%s' "$ev2" | grep -o "\"linkId\":\"$QID\"" | wc -l) (target PRD tahap 10 = 1)"

B="$TMP/b.jar"
check "daftar B" 201 "$(curl -s -c "$B" -H "Origin: $ORIGIN" -H 'Content-Type: application/json' \
  -d "{\"email\":\"b@f1.invalid\",\"password\":\"$PW_B\",\"name\":\"Akun B\"}" \
  -w '\n%{http_code}' "$BASE/api/auth/register" | tail -1)"
check "B tidak melihat kejadian A" 0 "$(curl -s -b "$B" "$BASE/api/events" | grep -o '"id":"evt-' | wc -l)"
check "B tidak melihat tautan A" 0 "$(curl -s -b "$B" "$BASE/api/links" | grep -c 'f1a' || true)"

OLD=$(awk '$6=="auth_token"{print $7}' "$A")
check "keluar A" 200 "$(curl -s -D "$TMP/logout.headers" -o /dev/null -b "$A" -X POST \
  -H "Origin: $ORIGIN" -H 'Content-Type: application/json' -d '{}' -w '%{http_code}' "$BASE/api/auth/logout")"
if grep -qi 'set-cookie: auth_token=;.*max-age=0' "$TMP/logout.headers"; then
  PASS=$((PASS+1)); say "PASS keluar menghapus cookie di peramban";
else FAIL=$((FAIL+1)); say "FAIL keluar tidak menghapus cookie"; fi
note "token lama dikirim manual setelah keluar = $(curl -s -o /dev/null -w '%{http_code}' \
  -H "Cookie: auth_token=$OLD" "$BASE/api/auth/me") (200 berarti belum dicabut di server)"

if grep -Eqi 'bearer ey|set-cookie: auth_token=ey|jwt-secret' "$LOG"; then
  FAIL=$((FAIL+1)); say "FAIL log server memuat token/kunci";
else PASS=$((PASS+1)); say "PASS log server tidak memuat sandi/token"; fi
check "health sesudah" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/health")"

say "RINGKAS PASS=$PASS FAIL=$FAIL NOTE=$NOTE"
[ "$FAIL" -eq 0 ]
