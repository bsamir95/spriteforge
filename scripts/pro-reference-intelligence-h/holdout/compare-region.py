# Independent scoring of frozen masks, no threshold modification.
import json, sys
from pathlib import Path
from PIL import Image

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('sample/pro-reference-intelligence-h/holdout')
candidate = root / 'proof/independent'
def opaque(p):
    im = Image.open(p).convert('RGBA')
    return {(x, y) for y in range(im.height) for x in range(im.width) if im.getpixel((x,y))[3]}
scores = []
for c in json.loads((candidate/'frozen-choices.json').read_text()):
    a, n = c['slug'], c['name']
    truth = opaque(root/a/('truth-'+n.split('-')[0]+'.png'))
    if n.startswith('window-'):
        x,y,w,h = [c['roi'][k] for k in ('x','y','width','height')]
        truth = {p for p in truth if x <= p[0] < x+w and y <= p[1] < y+h}
    for version in ('old','new'):
        selection = opaque(candidate/f'{a}-{n}-{version}-mask.png')
        tp = len(selection & truth)
        scores.append(dict(asset=a, part=n, version=version, truth=len(truth), selected=len(selection),
            correct=tp, false=len(selection-truth), precision=round(tp/len(selection)*100,2) if selection else None,
            recall=round(tp/len(truth)*100,2)))
print(json.dumps(scores,indent=2))
