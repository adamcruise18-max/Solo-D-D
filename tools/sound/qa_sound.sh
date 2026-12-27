#!/bin/sh
# Runs the game with LL_AUTOPLAY=sound and records what it plays (Linux, UPBGE in $1, output folder $2).
# LL_AUTOPLAY=sound_home records the home actions. Needs xvfb, pulseaudio, and game/last-light.blend (a build with LL_RINGS=0 is enough).
set -eu
U=$1; OUT=$2; HERE=$(cd "$(dirname "$0")/../.." && pwd)
mkdir -p "$OUT"
pulseaudio --check || pulseaudio --start --exit-idle-time=-1 --load="module-null-sink"
SINK=$(pactl list short sinks | awk '{print $2; exit}')
export LL_AUTOPLAY=${LL_AUTOPLAY-sound} LL_SOUND_LOG=1 LL_QA_OUT="$OUT" LL_SAVE="$OUT/save.json" LL_LOOK=off
parec -d "$SINK.monitor" --format=s16le --rate=48000 --channels=2 --file-format=wav "$OUT/game.wav" & REC=$!
python3 -c "import time; print('rec', '%.2f' % time.perf_counter())" > "$OUT/log.txt"
timeout "${QA_S:-240}" xvfb-run -a -s "-screen 0 640x480x24" "$U/blenderplayer" -w 320 240 0 0 "$HERE/game/last-light.blend" >> "$OUT/log.txt" 2>&1 || echo "exit $?" >> "$OUT/log.txt"
kill $REC
