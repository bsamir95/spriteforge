"""Independent PNG check of the authored cardinal view pilot. Pillow only.
Does not train, alter art, infer joints, or claim visual acceptance.
"""
from pathlib import Path
from PIL import Image
from collections import Counter
import sys,json
source=Path(sys.argv[1] if len(sys.argv)>1 else "sample/human-hybrid-authoring-pro/pose-scope/four-view-native.png")
im=Image.open(source).convert("RGBA")
assert im.size==(128,192),im.size
def components(im):
    p=im.load()
    rest={(x,y) for y in range(32) for x in range(32) if p[x,y][3]}
    parts=[]
    while rest:
        stack=[rest.pop()];n=1
        while stack:
            x,y=stack.pop()
            for dx,dy in ((-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)):
                q=(x+dx,y+dy)
                if q in rest:rest.remove(q);stack.append(q);n+=1
        parts.append(n)
    pix=[p[x,y] for y in range(32) for x in range(32)]
    b=im.getbbox()
    return {"components8":sorted(parts,reverse=True),"partialAlpha":sum(0<v[3]<255 for v in pix),
            "opaque":sum(v[3]==255 for v in pix),"blank":not bool(b),"edge":bool(b and (0 in b[:2] or 32 in b[2:]))}
results=[]
for c,d in enumerate(["down","left","right","up"]):
    for i in range(2):
        images=[im.crop((c*32,(i*3+j)*32,(c+1)*32,(i*3+j+1)*32)) for j in range(3)]
        pair=[components(x) for x in images]
        before,after,reset=[x.tobytes() for x in images]
        changed=sum(before[k:k+4]!=after[k:k+4] for k in range(0,len(before),4))
        results.append({"direction":d,"index":4+i,"before":pair[0],"copy":pair[1],"reset":pair[2],"changedRGBA":changed})
out={"scope":"8 real existing walk frames; original, selective copy, selective reset","frames":results,
     "changedCopyRGBA":sum(x["changedRGBA"] for x in results),"copyComponents":dict(Counter(len(x["copy"]["components8"]) for x in results)),
     "copyPartialAlpha":sum(x["copy"]["partialAlpha"] for x in results),"newBlank":sum(x["copy"]["blank"] and not x["before"]["blank"] for x in results),
     "newEdge":sum(x["copy"]["edge"] and not x["before"]["edge"] for x in results),
     "newDisconnected":sum(len(x["copy"]["components8"])>len(x["before"]["components8"]) for x in results)}
path=Path(sys.argv[2] if len(sys.argv)>2 else "output/human-hybrid/pose-native-python.json")
path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(out,indent=2)+"\n")
print({k:v for k,v in out.items() if k!="frames"})
