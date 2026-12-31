#!/usr/bin/env bash
# Usage: bash shorts/make.sh [a|b]   a = gameplay clip, b = quiz clip. Needs the site on http://localhost:8765/, node + playwright, ffmpeg
set -euo pipefail
MODE=${1:-a}; if [ "$MODE" = b ]; then OUT=shorts/out-b; REC=shorts/record-b.mjs; else OUT=shorts/out; REC=shorts/record.mjs; fi
rm -rf $OUT; node $REC http://localhost:8765/ $OUT
node shorts/mix.mjs $OUT
ls -la $OUT/revillion-short.mp4
