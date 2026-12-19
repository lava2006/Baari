#!/usr/bin/env bash
set -euo pipefail

BASE="${API_URL:-http://127.0.0.1:3001}"
echo "=== Baari API Smoke Test against $BASE ==="

json_get() {
  node -e "const d = JSON.parse(process.argv[1]); console.log(d.$2 ?? '');" "$1"
}

echo "1. Health check"
curl -sf "$BASE/health" | tee /dev/stderr >/dev/null && echo ""

echo "2. Create queue"
CREATE=$(curl -sf -X POST "$BASE/queues" \
  -H "Content-Type: application/json" \
  -d '{"name":"AIIMS Delhi Gate 2","serviceStart":"07:00","pin":"1234","lat":28.5672,"lon":77.21,"places":[{"name":"Gate 2 Shelter","walkingMinutes":3,"note":"Warm mats"}]}')
echo "$CREATE"
QID=$(json_get "$CREATE" "queueId")
JK=$(json_get "$CREATE" "joinKey")
OP=$(json_get "$CREATE" "operatorToken")

echo "3. Join two families"
J1=$(curl -sf -X POST "$BASE/queues/$QID/tokens" \
  -H "Content-Type: application/json" \
  -d "{\"joinKey\":\"$JK\",\"name\":\"Meera\",\"phone\":\"9876500001\",\"lang\":\"en\"}")
T1=$(json_get "$J1" "tokenId")
echo "Family 1: $J1"

J2=$(curl -sf -X POST "$BASE/queues/$QID/tokens" \
  -H "Content-Type: application/json" \
  -d "{\"joinKey\":\"$JK\",\"name\":\"Ramesh\",\"phone\":\"9876500002\",\"lang\":\"hi\"}")
T2=$(json_get "$J2" "tokenId")
echo "Family 2: $J2"

echo "4. Wrong join key must return 403"
BAD_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/queues/$QID/tokens" \
  -H "Content-Type: application/json" \
  -d '{"joinKey":"BADKEY12"}')
echo "HTTP $BAD_CODE"
test "$BAD_CODE" -eq 403

echo "5. Operator calls next"
VER=$(json_get "$(curl -sf -H "Authorization: Bearer $OP" "$BASE/queues/$QID")" "version")
NEXT=$(curl -sf -X POST "$BASE/queues/$QID/next" \
  -H "Authorization: Bearer $OP" \
  -H "Content-Type: application/json" \
  -d "{\"version\":$VER}")
echo "$NEXT"

echo "6. Check token #2 live view"
curl -sf "$BASE/tokens/$T2"
echo ""

echo "7. Pause then close queue"
VER2=$(json_get "$NEXT" "version")
PAUSED=$(curl -sf -X POST "$BASE/queues/$QID/status" \
  -H "Authorization: Bearer $OP" \
  -H "Content-Type: application/json" \
  -d "{\"status\":\"paused\",\"version\":$VER2}")
echo "Paused: $PAUSED"

VER3=$(json_get "$(curl -sf -H "Authorization: Bearer $OP" "$BASE/queues/$QID")" "version")
curl -sf -X POST "$BASE/queues/$QID/status" \
  -H "Authorization: Bearer $OP" \
  -H "Content-Type: application/json" \
  -d "{\"status\":\"closed\",\"version\":$VER3}"
echo ""

echo "8. Join after close must return 409"
CLOSE_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/queues/$QID/tokens" \
  -H "Content-Type: application/json" \
  -d "{\"joinKey\":\"$JK\"}")
echo "HTTP $CLOSE_CODE"
test "$CLOSE_CODE" -eq 409

echo "=== SMOKE TEST PASSED ==="
