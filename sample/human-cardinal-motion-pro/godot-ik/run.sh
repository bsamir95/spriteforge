#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
package="$(realpath "${1:-../SpriteForge-Editable-Action-Pack.zip}")"
out="$(realpath -m "${2:-output/human-cardinal-godot-ik}")"
godot="${GODOT:-godot}"
test ! -e "$out/actor.tscn" || { echo "Choose a fresh output directory"; exit 2; }
mkdir -p "$out"
node sample/human-cardinal-motion-pro/godot-ik/prepare.mjs "$package" "$out" | tee "$out/prepare.log"
mkdir -p "$out"/{cache,config,data}
export XDG_CACHE_HOME="$out/cache" XDG_CONFIG_HOME="$out/config" XDG_DATA_HOME="$out/data"
"$godot" --headless --editor --path "$out" --import > "$out/import.log" 2>&1
timeout 60 "$godot" --headless --path "$out" --script build.gd > "$out/build.log" 2>&1
test -s "$out/actor.tscn"
sed -i '/config\/name=/a run/main_scene="res://actor.tscn"' "$out/project.godot"
# On a normal desktop use its real display. This opt-in is ONLY for an
# isolated CI/container with the Xorg dummy DDX and local network namespace.
# Xorg accepts local TCP connections; never use this no-auth mode on a shared network.
if [[ "${SF_ISOLATED_XORG:-0}" == 1 ]]; then
  cfg="$(mktemp -d)"
  cat > "$cfg/xorg.conf" <<'EOF'
Section "ServerFlags"
  Option "AutoAddDevices" "false"
  Option "AutoEnableDevices" "false"
  Option "DontVTSwitch" "true"
EndSection
Section "Device"
  Identifier "dummy"
  Driver "dummy"
  VideoRam 16384
EndSection
Section "Monitor"
  Identifier "monitor"
  HorizSync 30.0-80.0
  VertRefresh 60.0-75.0
  Modeline "800x600" 40.0 800 840 968 1056 600 601 605 628
EndSection
Section "Screen"
  Identifier "screen"
  Device "dummy"
  Monitor "monitor"
  DefaultDepth 24
  SubSection "Display"
    Depth 24
    Modes "800x600"
  EndSubSection
EndSection
EOF
  d=
  for i in $(seq 151 165); do
    if [[ ! -e "/tmp/.X$i-lock" ]]; then d="$i"; break; fi
  done
  test -n "$d"
  /usr/lib/xorg/Xorg ":$d" -config "$cfg/xorg.conf" -logfile "$out/Xorg.log" -noreset -ac -listen tcp > "$out/Xorg-stdout.log" 2>&1 &
  xorg_pid=$!
  trap 'kill "$xorg_pid" 2>/dev/null || true; wait "$xorg_pid" 2>/dev/null || true; rm -rf "$cfg"' EXIT
  export DISPLAY="127.0.0.1:$d" LIBGL_ALWAYS_SOFTWARE=1
  ready=0
  for i in $(seq 1 20); do
    if xdpyinfo >/dev/null 2>&1; then ready=1; break; fi
    sleep 0.5
  done
  test "$ready" == 1
fi
test -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}${SF_DESKTOP_DISPLAY:-}" || { echo "A non-headless display is required for framebuffer proof."; exit 3; }
timeout 180 "$godot" --path "$out" --rendering-method gl_compatibility --audio-driver Dummy --script verify.gd > "$out/runtime.log" 2>&1
test -s "$out/runtime-proof.json"
python3 sample/human-cardinal-motion-pro/godot-ik/proof.py "$out"
python3 sample/human-cardinal-motion-pro/godot-ik/package.py "$out"
cat "$out/runtime.log"
