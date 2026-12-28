#!/usr/bin/env bash
#
# Types, for CI, EAS and a hand run alike. Any type error fails it, and so does a tsc that cannot run: its own exit code
# is the answer, with nothing between it and the caller.
set -euo pipefail
cd "$(dirname "$0")/.."
./node_modules/.bin/tsc --noEmit -p tsconfig.json
echo "Typecheck OK."
