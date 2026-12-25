"""Source-only conservative contour proposal, with no model or network.
Only one-pixel exterior notches in explicitly marked locations are eligible.
Four-connected exterior, exact three cardinal support pixels, no hole filling.
"""
import base64
import hashlib
import json
import sys

def propose(packet):
    if set(packet) != {"width","height","source","owner","review","protected","palette","digest"}:
        raise ValueError("invalid packet")
    w,h = packet["width"],packet["height"]
    if type(w) is not int or type(h) is not int or not (3<=w<=256 and 3<=h<=256):
        raise ValueError("invalid dimensions")
    n=w*h
    def raw(name,length):
        value=base64.b64decode(packet[name],validate=True)
        if len(value)!=length: raise ValueError("invalid buffer")
        return value
    src,owner,review,protected=raw("source",4*n),raw("owner",4*n),raw("review",n),raw("protected",n)
    palette=packet["palette"]
    if not isinstance(palette,list) or not 1<=len(palette)<=256 or any(not isinstance(c,str) or len(c)!=7 or c[0]!='#' or c!=c.lower() or any(a not in '0123456789abcdef' for a in c[1:]) for c in palette):
        raise ValueError("invalid palette")
    if not set(review)<= {0,1} or not set(protected)<= {0,1}: raise ValueError("invalid masks")
    digest=hashlib.sha256(src+owner+review+protected+f"{w},{h};".encode()+",".join(palette).encode()).hexdigest()
    if digest!=packet["digest"]: raise ValueError("invalid digest")
    exterior=set()
    stack=[i for i in range(n) if i%w in (0,w-1) or i//w in (0,h-1)]
    def neighbors(i):
        x,y=i%w,i//w
        return [k for k,ok in ((i-1,x>0),(i+1,x<w-1),(i-w,y>0),(i+w,y<h-1)) if ok]
    while stack:
        i=stack.pop()
        if i in exterior or src[4*i+3]: continue
        exterior.add(i);stack.extend(neighbors(i))
    edits=[]
    for i in range(n):
        if not review[i] or protected[i] or i not in exterior or len(neighbors(i))!=4 or owner[4*i+3]: continue
        ns=neighbors(i)
        if any(protected[j] for j in ns): continue
        supported=[j for j in ns if src[4*j+3]==255]
        if len(supported)!=3 or sum(src[4*j+3]==0 for j in ns)!=1: continue
        colors={src[4*j:4*j+4] for j in supported}
        if len(colors)!=1 or any(owner[4*j:4*j+4]!=src[4*j:4*j+4] for j in supported): continue
        rgb="#"+next(iter(colors))[:3].hex()
        if rgb not in palette: continue
        # A proposal is independent from other proposals, never chained.
        if any(abs(e["x"]-i%w)+abs(e["y"]-i//w)<=2 for e in edits): continue
        edits.append({"x":i%w,"y":i//w,"color":rgb})
        if len(edits)==4: break
    return {"digest":digest,"operation":"fill-exterior-notch","edits":edits}

if __name__=="__main__":
    try:
        inp=sys.stdin.read(2_000_001)
        if len(inp)>2_000_000: raise ValueError("input too large")
        print(json.dumps(propose(json.loads(inp)),separators=(",",":")))
    except (ValueError,TypeError,KeyError,OverflowError) as e:
        print(str(e),file=sys.stderr);sys.exit(2)
