"""Independent OpenCV re-read of the actual Phaser viewport's reviewed prop."""
import json
from pathlib import Path
import sys
import cv2
import numpy as np

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('sample/reference-06-workflow/engine-placement')
source = Path('sample/reference-06-workflow/heldout-materials/apothecary-shelf-reviewed-asset.png')
proof = json.loads((root / 'proof.json').read_text())
a = cv2.imread(str(source), cv2.IMREAD_UNCHANGED)
q = cv2.imread(str(root / 'phaser-runtime/harbor-court-phaser-viewport.png'), cv2.IMREAD_UNCHANGED)
assert a.ndim == q.ndim == 3 and a.shape[2] == q.shape[2] == 4
x, y = (v - u for v, u in zip(proof['position'], proof['anchor']))
h, w = a.shape[:2]
assert x >= 0 and y >= 0 and x + w <= q.shape[1] and y + h <= q.shape[0]
mask = a[:, :, 3] == 255
crop = q[y:y+h, x:x+w]
differ = (a != crop).any(axis=2) & mask
report = {'scope': 'actual Phaser viewport source-coordinate opaque texels', 'nativeOpaque': int(mask.sum()), 'mismatched': int(differ.sum()), 'backend': cv2.__version__}
assert report['nativeOpaque'] == proof['nativeOpaquePlacementPixels'] and not report['mismatched'], report
(root / 'independent-phaser-rgba-proof.json').write_text(json.dumps(report, indent=2) + '\n')
print('PASS actual Phaser opaque RGBA', report)
