#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
zip="$(realpath "$1")"; out="$(realpath -m "$2")"
godot="${GODOT:-/opt/godot/4.8/Godot_v4.8-stable_linux.x86_64}"
mkdir -p "$out"; dir=$(mktemp -d); trap 'rm -rf "$dir"' EXIT
mkdir -p "$dir/pack" "$dir/env/cache" "$dir/env/share" "$dir/env/config"
export XDG_CACHE_HOME="$dir/env/cache" XDG_DATA_HOME="$dir/env/share" XDG_CONFIG_HOME="$dir/env/config"
unzip -q "$zip" -d "$dir/pack"
cp sample/character-native-interaction-pro/runtime/verify-all.gd "$dir/"
printf 'config_version=5\n[application]\nconfig/name="SpriteForge native interaction QA"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n[debug]\nfile_logging/enable_file_logging=false\n' > "$dir/project.godot"
"$godot" --headless --editor --path "$dir" --import > "$out/import.log" 2>&1
timeout 90 "$godot" --headless --path "$dir" --audio-driver Dummy --fixed-fps 120 --script verify-all.gd > "$out/runtime.log" 2>&1 || { cat "$out/runtime.log"; exit 1; }
cp "$dir/runtime-proof.json" "$out/runtime-proof.json"
tail -3 "$out/runtime.log"
