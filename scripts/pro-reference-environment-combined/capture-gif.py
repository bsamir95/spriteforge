"""Encode actual native canvas captures without altering any RGB pixels."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageSequence

if len(sys.argv) != 2:
    raise SystemExit("Usage: python capture-gif.py <proof-directory>")
out = Path(sys.argv[1])
report_path = out / "combined-runtime-report.json"
report = json.loads(report_path.read_text())
frames = [Image.open(p).convert("RGB") for p in sorted((out / "gif-frames").glob("*.png"))]
assert len(frames) == report["phaser"]["actualCaptureFrames"] == 17
assert all(f.size == (384, 320) for f in frames)
palette = sorted(set().union(*(set(f.get_flattened_data()) for f in frames)))
assert len(palette) <= 256, "Refuse a lossy GIF palette"
lookup = {color: i for i, color in enumerate(palette)}
raw = [f.tobytes() for f in frames]
durations = [max(10, round(t / 10) * 10) for t in report["phaser"]["captureIntervalsMs"]]
assert len(durations) == len(frames)
mapped, originals, times = [], [], []
for image, rgb, duration in zip(frames, raw, durations):
    if originals and rgb == originals[-1]:
        times[-1] += duration
        continue
    p = Image.frombytes("P", image.size, bytes(lookup[c] for c in image.get_flattened_data()))
    p.putpalette([v for c in palette for v in c] + [0] * (768 - 3 * len(palette)))
    mapped.append(p)
    originals.append(rgb)
    times.append(duration)
for scale, name in [(1, "actual-gameplay-native.gif"), (2, "actual-gameplay-2x.gif")]:
    imgs = mapped if scale == 1 else [im.resize((768, 640), Image.Resampling.NEAREST) for im in mapped]
    path = out / name
    imgs[0].save(path, save_all=True, append_images=imgs[1:], duration=times, disposal=2, optimize=False)
    with Image.open(path) as gif:
        assert gif.n_frames == len(imgs)
        for i, frame in enumerate(ImageSequence.Iterator(gif)):
            expected = Image.frombytes("RGB", (384, 320), originals[i])
            if scale == 2:
                expected = expected.resize((768, 640), Image.Resampling.NEAREST)
            assert frame.convert("RGB").tobytes() == expected.tobytes(), (name, i)
native = Image.open(out / "actual-native.png").convert("RGB")
assert native.size == (384, 320)
native.resize((768, 640), Image.Resampling.NEAREST).save(out / "actual-native-2x.png")
report["capture"] = {
    "captureFrames": len(frames), "encodedFrameCount": len(mapped),
    "paletteColors": len(palette), "gifDecodedRgbExact": True, "durationMs": sum(times),
    "loop": False,
    "note": "Actual sampled canvas capture; no continuous or seamless loop claim. Capture intervals rounded to GIF 10ms."
}
report_path.write_text(json.dumps(report, indent=2) + "\n")
print(report["capture"])
