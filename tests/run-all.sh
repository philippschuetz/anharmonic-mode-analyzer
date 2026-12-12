#!/bin/sh
# Runs every AMA test. Needs node and python3; the browser tests need Playwright with Chromium
# (PLAYWRIGHT=/path/to/node_modules/playwright if it is not on the module path).
cd "$(dirname "$0")" || exit 1
status=0
run() { printf '\n== %s\n' "$1"; shift; "$@" || status=1; }
run "markup balance"          python3 markup.test.py ../src/index.html
run "phase logic"             node phase.test.js
run "trim-log"                node trim.test.js
for t in smoke phase onboarding series release demo window; do
  run "browser: $t"           node "$t.browser.js"
done
grep -n "XMLHttpRequest\|WebSocket\|sendBeacon\|EventSource\|fetch(\"http\|fetch('http" ../src/index.html && { echo "external request code found"; status=1; }
[ $status -eq 0 ] && printf '\nall tests passed\n' || printf '\nSOME TESTS FAILED\n'
exit $status
