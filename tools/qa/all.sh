#!/bin/sh
# all.sh OUT PICK SECS chapters...   plays chapters side by side, two at a time
out=$1; pick=$2; secs=$3; shift 3
cd "$(dirname "$0")/../.."
printf '%s\n' "$@" | xargs -P 3 -I{} sh -c "timeout $((secs + 50)) node tools/qa/playthrough.mjs {} $pick $secs > $out/p_{}_$pick.log 2>&1"
