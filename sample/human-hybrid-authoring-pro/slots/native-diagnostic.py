"""Independent Pillow read-only native alpha/component check; not an art score."""
import json, sys
from pathlib import Path
from PIL import Image

path=Path(sys.argv[1] if len(sys.argv)>1 else Path(__file__).with_name("selected-slots-before-after-native.png"))
out=Path(sys.argv[2]) if len(sys.argv)>2 else None
im=Image.open(path).convert("RGBA")
assert im.size==(224,128)

def metrics(src):
    pixels=src.load()
    alpha={(x,y) for y in range(32) for x in range(32) if pixels[x,y][3]}
    pending=set(alpha)
    components=[]
    while pending:
        q=[pending.pop()]
        size=1
        while q:
            x,y=q.pop()
            for dx,dy in ((0,-1),(0,1),(-1,0),(1,0),(-1,-1),(-1,1),(1,-1),(1,1)):
                p=(x+dx,y+dy)
                if p in pending:
                    pending.remove(p)
                    q.append(p)
                    size+=1
        components.append(size)
    return {"opaqueOrPartial":len(alpha),"components":sorted(components,reverse=True),
            "partialAlpha":sum(0<pixels[x,y][3]<255 for y in range(32) for x in range(32)),
            "edgePixels":sum(x in [0,31] or y in [0,31] for x,y in alpha)}

results=[]
for row,indices in enumerate(([85,86,87,88,89,90,91],[27,28,33,36])):
    for col,index in enumerate(indices):
        a=im.crop((32*col,row*64,32*col+32,row*64+32))
        b=im.crop((32*col,row*64+32,32*col+32,row*64+64))
        ma,mb=metrics(a),metrics(b)
        exact_alpha=a.getchannel("A").tobytes()==b.getchannel("A").tobytes()
        assert exact_alpha and ma==mb
        assert len(mb["components"])==1 and mb["partialAlpha"]==mb["edgePixels"]==0
        results.append({"frame":index,"before":ma,"after":mb,"alphaExact":exact_alpha})
proof={"native":True,"selectedFrames":len(results),"alphaExact":all(x["alphaExact"] for x in results),
       "oneComponentAll":True,"partialAlphaPixels":0,"edgePixels":0,"rows":results,
       "scope":"Pixel connectivity/alpha only. Not a physical contact or artistic acceptance check."}
report=json.dumps(proof,indent=2)
if out:out.write_text(report+"\n",encoding="utf-8")
print(report)
