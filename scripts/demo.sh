#!/usr/bin/env bash
# End-to-end run on qorechain-diana. Requires: funded + registered profiles (see README), EXQ_HOME, passphrase file.
set -euo pipefail
cd "$(dirname "$0")/.."
CLI="node packages/cli/dist/main.js"
PASSFILE="${EXQ_PASSFILE:-${EXQ_HOME:-$HOME/.config/exeetqi}/.pass}"
EX="${EXQ_EXCHANGE:-demo-exchange}"; CASE="${CASE_ID:-meridian-demo}"
run() { $CLI --passphrase-file "$PASSFILE" --vault "$EX" "$@"; }
T=$(run --role T whoami --json | node -e 'process.stdin.on("data",d=>console.log(JSON.parse(d).address))')
echo "== publish signed recipient cards into the exchange folder (register is idempotent)"
for r in S T C; do run --role $r register; done
echo "== Meridian Billing runs (the vendor's original service)"; PORT=18180 node fixtures/meridian/app.mjs & ORIG=$!; trap 'kill $ORIG 2>/dev/null || true' EXIT; sleep 1
curl -s localhost:18180/health; echo; curl -s localhost:18180/invoices/INV-001; echo
run --role S prepare --fixture fixtures/meridian
BUNDLE=$(ls -t "${EXQ_HOME:-$HOME/.config/exeetqi}"/vendor/prepared/*.bundle.json | head -1)
run --role S deposit --bundle "$BUNDLE" --case "$CASE" --trustee "$T" --yes
run --role T import "$EX/$CASE" --case "$CASE"
run --role T test --case "$CASE"
run --role C import "$EX/$CASE" --case "$CASE"
run --role C request --case "$CASE" --reason "supplier unavailable"
run --role T import "$EX/$CASE" --case "$CASE"
run --role T release --case "$CASE" --decision approve --yes
run --role C import "$EX/$CASE" --case "$CASE"
echo "== Stopping the original service"; kill $ORIG; wait $ORIG 2>/dev/null || true; trap - EXIT
rm -rf restored; run --role C recover --case "$CASE" --out restored --original-url http://127.0.0.1:18180
run verify "$EX/$CASE" --chain --reproduce
run report "$EX/$CASE" --chain --reproduce --html --out proof.html
run report "$EX/$CASE" --chain --reproduce --out report.json
