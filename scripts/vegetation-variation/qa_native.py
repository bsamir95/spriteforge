"""Independent optional exact-pixel check of vegetation replay evidence.

Requires Pillow only. Does not create or modify images/recipes. Contact tests
are limited to declared native joint neighborhoods and selected opaque layers;
not a semantic, visual, or biological classifier.
"""
import argparse
import hashlib
import json
from collections import deque
from pathlib import Path

from PIL import Image

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def occupied(path):
    rgba = Image.open(path).convert("RGBA")
    alpha = rgba.getchannel("A")
    assert set(alpha.tobytes()) <= {0, 255}, f"partial alpha: {path}"
    return rgba, {(x, y) for y in range(rgba.height) for x in range(rgba.width)
                  if alpha.getpixel((x, y)) == 255}

def components(mask):
    todo = set(mask)
    found = 0
    while todo:
        found += 1
        stack = deque([todo.pop()])
        while stack:
            x, y = stack.pop()
            for pt in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                if pt in todo:
                    todo.remove(pt)
                    stack.append(pt)
    return found

def local_contact(a,b,target,r):
    tx,ty = target
    within = lambda p: abs(p[0]-tx)<=r and abs(p[1]-ty)<=r
    a,b = {p for p in a if within(p)},{p for p in b if within(p)}
    ah,bh=set(),set()
    for x,y in b:
        for q in ((x,y),(x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if q in a:
                ah.add(q);bh.add((x,y))
    return min(len(ah),len(bh)),len(ah),len(bh),len(a&b)

def run(directory):
    root=Path(directory)
    m=json.loads((root/"manifest.json").read_text())
    assert digest(root/m["portable"])==m["portableSha256"]
    palette={tuple(bytes.fromhex(x[1:])) for x in m["palette"]}
    report=[]
    for a in m["assets"]:
        slug=a["slug"]
        image,vis=occupied(root/(slug+".png"))
        assert digest(root/(slug+".png"))==a["sha256"]
        assert image.size==(a["width"],a["height"])
        assert all(image.getpixel(p)[:3] in palette for p in vis)
        groups={}
        for l in a["layers"]:
            path=root/l["file"]
            assert digest(path)==l["sha256"]
            im,o=occupied(path)
            assert im.size==image.size
            groups.setdefault(l["partIndex"],set()).update(o)
        structural=set.union(*(s for i,s in groups.items() if i>0))
        assert components(structural)==a["connectedComponents"]==1
        assert len(structural)==a["opaqueStructure"]
        assert set.union(*groups.values())==vis
        for c in a["attachments"]:
            actual=local_contact(groups[c["parentPart"]],groups[c["partIndex"]],c["target"],c["radius"])
            assert actual==(c["contactPixels"],c["parentPixels"],c["childPixels"],c["overlapPixels"])
        x,y=a["anchor"]
        contact={p for p in structural if abs(p[0]-x)<=8 and abs(p[1]-y)<=2}
        assert contact, f"no visible root near ground anchor: {slug}"
        c=a["collision"];foot=sum(c["x"]<=u<c["x"]+c["width"] and c["y"]<=v<c["y"]+c["height"] for u,v in structural)
        assert foot>0,"collision footprint must intersect structural art"
        report.append({"slug":slug,"binaryAlpha":True,"paletteExact":True,"structureComponents4":1,"opaqueStructure":len(structural),
                       "groundAnchorNearSupportPixels":len(contact),"collisionFootprintOpaquePixels":foot,
                       "guardedJoints":len(a["attachments"]),"allDeclaredJointMetricsExact":True})
    return {"scope":"independent raster QA only, not artistic assessment","assets":report}

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("directory")
    p.add_argument("--out")
    args=p.parse_args()
    result=json.dumps(run(args.directory),ensure_ascii=False,indent=2)+"\n"
    if args.out: Path(args.out).write_text(result)
    print(result,end="")
