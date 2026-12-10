#!/usr/bin/env bash
# Server API smoke test. Usage: tests/api-test.sh http://localhost:8080
# Run after the web app has been opened once (that loads the simulated data into SQLite).
set -u
B="${1:-http://localhost:8080}"; ok=0; bad=0
check() { if echo "$2" | grep -q "$3"; then echo "PASS $1"; ok=$((ok+1)); else echo "FAIL $1: $2"; bad=$((bad+1)); fi; }
check "health"            "$(curl -s "$B/api/index.php?r=health")" '"ok":true'
check "initialised"       "$(curl -s "$B/api/index.php?r=health")" '"initialised":true'
check "ledger verifies"   "$(curl -s "$B/api/index.php?r=verify")" '"ok":true'
check "stats"             "$(curl -s "$B/api/index.php?r=stats")" '"projects"'
check "stale write refused" "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/api/index.php?r=sync" -H 'Content-Type: application/json' -d '{"version":-5,"records":[],"blocks":[]}')" '409'
check "forged block refused" "$(curl -s -X POST "$B/api/index.php?r=sync" -H 'Content-Type: application/json' -d "{\"version\":$(curl -s "$B/api/index.php?r=health" | sed 's/.*"version":\([0-9]*\).*/\1/'),\"records\":[],\"blocks\":[{\"i\":999999,\"ts\":\"x\",\"type\":\"X\",\"rt\":\"Project\",\"rid\":\"x\",\"dh\":\"x\",\"ph\":\"x\",\"h\":\"x\"}]}")" 'does not follow'
check "reset needs token" "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/api/index.php?r=reset" -d '{}')" '403'
check "database not downloadable" "$(curl -s -o /dev/null -w '%{http_code}' "$B/data/cdf-lgmis.sqlite")" '40[34]'
U="$B/api/ussd.php"; P="sessionId=t1&serviceCode=*384*2026%23&phoneNumber=%2B265990000001"
check "USSD menu"         "$(curl -s "$U" -d "$P&text=")" 'CON CDF Malawi'
check "USSD complaint"    "$(curl -s "$U" -d "$P&text=2*2*KAR*1*2*No%20contractor%20on%20site*2")" 'END Complaint GRV-'
check "USSD need"         "$(curl -s "$U" -d "$P&text=3*KAR*1*3*Borehole%20for%20Uliwa%20school")" 'END Request NEED-'
check "ledger still verifies" "$(curl -s "$B/api/index.php?r=verify")" '"ok":true'
echo "$ok passed, $bad failed"; [ "$bad" -eq 0 ]
