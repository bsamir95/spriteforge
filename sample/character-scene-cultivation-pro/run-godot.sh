#!/usr/bin/env bash
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
out="$(realpath -m "$1")"
godot="${GODOT:-/opt/godot/4.8/Godot_v4.8-stable_linux.x86_64}"
dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
mkdir -p "$dir/env/cache" "$dir/env/share" "$dir/env/config"
export XDG_CACHE_HOME="$dir/env/cache" XDG_DATA_HOME="$dir/env/share" XDG_CONFIG_HOME="$dir/env/config"
unzip -q "$out/godot.zip" -d "$dir"
cp "$root/sample/character-scene-cultivation-pro/verify-cultivation.gd" "$dir/"
"$godot" --headless --editor --path "$dir" --import > "$out/godot-import.log" 2>&1
timeout 90 "$godot" --headless --path "$dir" --audio-driver Dummy --fixed-fps 60 --script res://verify-cultivation.gd > "$out/godot-runtime.log" 2>&1 || { cat "$out/godot-runtime.log"; exit 1; }
cp "$dir/cultivation-runtime-proof.json" "$out/godot-runtime-proof.json"
for f in "$dir"/harvest-*-actual-layers.png; do if [[ -f "$f" ]]; then cp "$f" "$out/"; fi; done
node --input-type=module - "$out" <<'JS'
import fs from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const d=process.argv[2],p=join(d,'godot-runtime-proof.json'),r=JSON.parse(fs.readFileSync(p))
r.godotZipSha256=createHash('sha256').update(fs.readFileSync(join(d,'godot.zip'))).digest('hex')
fs.writeFileSync(p,JSON.stringify(r,null,2)+'\n')
JS
tail -5 "$out/godot-runtime.log"
