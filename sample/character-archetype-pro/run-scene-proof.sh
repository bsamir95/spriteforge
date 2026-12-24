#!/usr/bin/env bash
# Actual separate scene verification for one directional asset.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
zip="$(realpath "$1")"; out="$(realpath -m "$2")"; speed="${3:-10}"
godot="${GODOT:-/opt/godot/4.8/Godot_v4.8-stable_linux.x86_64}"
scene="$PWD/sample/character-animation-original-pro/scene"
mkdir -p "$out"
SF_PLAYER_WALK_SPEED="$speed" SF_PLAYER_WALK_PROJECTION_Y=.5 SF_PLAYER_DIRECTION_MODE=eight SF_PLAYER_AUTHORED_ANCHOR=1 node "$scene/prepare.mjs" . "$zip" "$out" > "$out/prepare.log" 2>&1
dir="$(mktemp -d)"; trap 'rm -rf "$dir"' EXIT
unzip -q "$out/godot.zip" -d "$dir"
cp "$scene/verify-scene.gd" "$dir/"
("$godot" --headless --editor --path "$dir" --import > "$out/godot-import.log" 2>&1 && "$godot" --headless --path "$dir" --audio-driver Dummy --script verify-scene.gd > "$out/godot-scene-runtime.log" 2>&1) &
godotpid=$!
status=0
node "$scene/check-phaser.mjs" . "$out" > "$out/phaser-run.log" 2>&1 || status=$?
godotstatus=0
wait "$godotpid" || godotstatus=$?
echo "Phaser=$status, Godot=$godotstatus"
test "$status" = 0 && test "$godotstatus" = 0
