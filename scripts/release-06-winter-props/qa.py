"""Independent native pixel observations; does not alter or grade artwork."""
from PIL import Image
from collections import deque
from pathlib import Path
from itertools import combinations
import json, sys, hashlib
root=Path(sys.argv[1] if len(sys.argv)>1 else 'sample/release-06-winter-props')
meta=json.loads((root/'manifest.json').read_text())
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def pix(path):
    im=Image.open(path).convert('RGBA')
    return im, {(x,y) for y in range(im.height) for x in range(im.width) if im.getpixel((x,y))[3]!=0}
def components(mask):
    todo=set(mask); sizes=[]
    while todo:
        q=deque([todo.pop()]); c=1
        while q:
            x,y=q.popleft()
            for i in (-1,0,1):
                for j in (-1,0,1):
                    if (x+i,y+j) in todo:
                        todo.remove((x+i,y+j));q.append((x+i,y+j));c+=1
        sizes.append(c)
    return sorted(sizes, reverse=True)
rows=[]; shapes={}
for r in meta['assets']:
    assert digest(root/r['nativeFile'])==r['nativeSha256']
    im,mask=pix(root/r['nativeFile'])
    assert im.size==(r['width'],r['height'])
    alpha=set(im.getchannel('A').getdata()); assert alpha<={0,255}
    box=im.getbbox(); assert box is not None and box[0]>0 and box[1]>0 and box[2]<im.width and box[3]<im.height
    # Ground is a separate editable layer. Compare object silhouettes by
    # union of subsequent opaque layer masks—not by thresholding snow colour.
    object_mask=set()
    for l in r['layers'][1:]:
        assert digest(root/l['file'])==l['sha256']
        _,p=pix(root/l['file']);object_mask|=p
    comps=components(object_mask)
    assert comps and len(comps)==1,(r['slug'],comps)
    colors=set('#%02x%02x%02x'%im.getpixel(xy)[:3] for xy in mask)
    assert colors<=set(meta['palette'])
    if r['chimney']:
        cp=tuple(r['chimney']); assert cp in object_mask
        # Source chimney opening anchor must land on a dark, supported pixel.
        chimney_rgba=im.getpixel(cp)
        assert chimney_rgba[3]==255 and max(chimney_rgba[:3])<120
    else: chimney_rgba=None
    ax,ay=r['anchor'];shapes[r['slug']]={(x-ax,y-ay) for x,y in object_mask}
    rows.append(dict(slug=r['slug'],canvas=list(im.size),visibleBoundingBox=list(box),
                     opaquePixels=len(mask),paletteColors=len(colors),
                     structuralConnectedComponents=comps,chimneyRGBA=chimney_rgba))
pairs=[]
for a,b in combinations(list(shapes)[:4],2):
    sa,sb=shapes[a],shapes[b]
    pairs.append(dict(a=a,b=b,anchorAlignedSilhouetteIoU=round(len(sa&sb)/len(sa|sb),4)))
assert all(p['anchorAlignedSilhouetteIoU']<.85 for p in pairs)
report=dict(nativeAssets=len(rows),allBinaryAlpha=True,allMargins=True,allSingleStructuralComponent=True,
            originalShapeComparison=pairs,assets=rows,note='Ground-excluded, anchor-aligned native silhouette IoU demonstrates differing outlines, not species accuracy or artistic rating.')
(root/'python-native-qa.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
