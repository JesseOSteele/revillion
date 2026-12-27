#!/usr/bin/env bash
# Usage: bash shorts/make.sh   (needs the site on http://localhost:8765/, node + playwright, ffmpeg)
set -euo pipefail
OUT=shorts/out; rm -rf $OUT; node shorts/record.mjs http://localhost:8765/ $OUT
VID=$(node -e 'const m=require("./shorts/out/meta.json");console.log(m.video)'); SECS=$(node -e 'console.log(require("./shorts/out/meta.json").secs)')
# trim the page-load part (record started ~2.5s before the clip), scale 2x with hard pixels, add the original music with a fade out
START=$(node -e 'console.log(2.2)')
ffmpeg -loglevel error -y -ss $START -i "$VID" -stream_loop -1 -i shorts/music.mp3 -t "$SECS" \
  -vf "scale=1080:1920:flags=neighbor,format=yuv420p" -r 30 -c:v libx264 -preset veryfast -crf 20 \
  -af "afade=t=out:st=$(node -e "console.log(Math.max(0,$SECS-2.5))"):d=2.5" -c:a aac -b:a 128k -shortest -movflags +faststart $OUT/revillion-short.mp4
node -e 'const m=require("./shorts/out/meta.json");require("fs").writeFileSync("shorts/out/title.txt",m.title);require("fs").writeFileSync("shorts/out/description.txt",m.description)'
ls -la $OUT/revillion-short.mp4
