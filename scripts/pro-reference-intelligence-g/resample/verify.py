"""Independent read-only proof; Pillow optional. No model, no quality-score inference."""
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image

manifest_path, output_path = map(Path, sys.argv[1:3])
manifest = json.loads(manifest_path.read_text())
proof = json.loads((output_path / "benchmark.json").read_text())
results = []
for fixture, metrics in zip(manifest["inputs"], proof, strict=True):
    name = fixture["name"]
    assert name == metrics["name"]
    src = Path(fixture["path"])
    assert hashlib.sha256(src.read_bytes()).hexdigest() == metrics["sourceSha256"]
    palette = {tuple(bytes.fromhex(c[1:])) for c in fixture.get("palette", manifest["palette"])}
    images = [Image.open(output_path / f"{name}-{kind}.png").convert("RGBA") for kind in ("nearest", "vote", "details")]
    shape = tuple(metrics["canvas"])
    base = list(images[0].get_flattened_data() if hasattr(images[0], 'get_flattened_data') else images[0].getdata())
    changed = []
    singletons = []
    for im in images:
        assert im.size == shape
        pixels = list(im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata())
        assert all(x[3] == y[3] and (not x[3] or x[3] == 255 and x[:3] in palette) for x, y in zip(pixels, base, strict=True))
        changed.append(sum(x != y for x, y in zip(pixels, base, strict=True)))
        w,h = shape
        singletons.append(sum(pixels[y*w+x][3] == 255 and sum(
            pixels[yy*w+xx] == pixels[y*w+x]
            for yy in range(max(0,y-1),min(h,y+2)) for xx in range(max(0,x-1),min(w,x+2))
        ) == 1 for y in range(h) for x in range(w)))
    assert changed == [0, metrics["majority"]["changedColorPixels"], metrics["details"]["changedColorPixels"]]
    assert singletons == metrics["isolated8NeighborPixels"]
    for ink, expected in metrics["detailSwatchOutputCounts"].items():
        swatch = tuple(bytes.fromhex(ink[1:])) + (255,)
        assert [list(im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()).count(swatch) for im in images] == expected
    board = Image.open(output_path / f"{name}-1x.png").convert("RGBA")
    zoomed = Image.open(output_path / f"{name}-4x.png").convert("RGBA")
    assert board.resize((board.width*4,board.height*4),Image.Resampling.NEAREST).tobytes() == zoomed.tobytes()
    results.append({"name": name, "alphaExact": True, "paletteExact": True, "sourceSha256Exact": True, "changed": changed, "isolated": singletons, "nativeBoardZoomExact": True})
print(json.dumps(results,indent=2))
