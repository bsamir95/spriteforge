"""Independent image-level evidence audit. No generator, training or mutation."""
import json
import hashlib
import sys
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
PROOF = ROOT / "sample/reference-06-readiness"
def image(path):
    b = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    assert b is not None and b.ndim == 3 and b.shape[2] == 4, str(path)
    return b
def diff(a,b):
    assert a.shape == b.shape
    return int(np.any(a != b, axis=2).sum())
def metric(a, b):
    a, b = a[:, :, 3] > 0, b[:, :, 3] > 0
    return {"tp": int((a & b).sum()), "fp": int((a & ~b).sum()), "fn": int((~a & b).sum())}

root = PROOF / "material-segmentation"
table = json.loads((root/"report.json").read_text())["results"]
seg = []
for row in table:
    slug = row["slug"]
    source = root/f"{slug}-source.png"
    assert hashlib.sha256(source.read_bytes()).hexdigest() == row["sourceSha256"]
    sums = {}
    for mode, reported in [("marker", "markerOnly"), ("legacy", "reviewedSwatchesLegacy"), ("strict", "sharedColorResidual")]:
        actual = []
        for i, expected in enumerate(row[reported]["parts"]):
            truth = image(root/f"{slug}-truth-{i}.png")
            predicted = image(root/f"{slug}-{mode}-part-{i}.png")
            assert truth.shape == predicted.shape == image(source).shape
            m = metric(predicted, truth)
            assert all(m[k] == expected[k] for k in m), (slug, mode, i, m, expected)
            actual.append(m)
        sums[mode] = {k: sum(m[k] for m in actual) for k in actual[0]}
    seg.append({"asset": slug, **sums})

grid = []
root = PROOF/"harmonic-grid"
for row in json.loads((root/"report.json").read_text())["rows"]:
    folder=root/row["asset"]
    a=image(folder/"native-ground-truth.png"); b=image(folder/"reviewed-recovered-4x.png")
    assert diff(a,b)==0
    assert list(a.shape[:2][::-1])==row["native"]
    # OpenCV's BGRA representation is converted independently to RGBA.
    assert hashlib.sha256(cv2.cvtColor(a,cv2.COLOR_BGRA2RGBA).tobytes()).hexdigest()==row["groundTruthRgbaSha256"]
    grid.append({"asset":row["asset"],"nativePixels":a.shape[0]*a.shape[1],"differentPixels":diff(a,b)})

root=ROOT/"sample/material-relief-mask-plane-pilot"
r=json.loads((root/"report.json").read_text())
source=image(root/"castle-source.png")
relief={"legacyFalseChanges": diff(source,image(root/"castle-legacy-false-relief.png")),
        "namedFalseChanges":diff(source,image(root/"castle-named-flat.png")),
        "validSlopeChanges":diff(source,image(root/"castle-named-slope.png"))}
assert all(relief[k]==r[k] for k in relief), (relief,r)
report={"method":"Independent OpenCV BGRA read + NumPy per-pixel comparisons, no model or artwork generation",
        "numpy":np.__version__,"opencv":cv2.__version__,"segmentation":seg,"grid":grid,"relief":relief}
encoded=json.dumps(report,indent=2)+"\n"
if len(sys.argv)>1: Path(sys.argv[1]).write_text(encoded)
print(encoded)
