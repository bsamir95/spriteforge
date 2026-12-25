"""Optional, source-only evidence for explicitly reviewed minority pixel samples.
Never chooses artist intent, interpolates, blends alpha or writes artwork.
"""
import base64
from collections import Counter
import hashlib
import json
import sys

def digest(b):
    return hashlib.sha256(b).hexdigest()

def evidence(p):
    if set(p) != {"width","height","scale","crop","source","majority","sourceSha256","majoritySha256","palette","marks","reviewSha256"}:
        raise ValueError("invalid packet")
    w,h,k=p["width"],p["height"],p["scale"]
    if not all(type(x) is int for x in (w,h,k)) or not (1<=w<=512 and 1<=h<=512 and 2<=k<=16):
        raise ValueError("invalid dimensions")
    crop=p["crop"]
    if not isinstance(crop,list) or len(crop)!=4 or not all(type(x) is int for x in crop):
        raise ValueError("invalid crop")
    left,top,cw,ch=crop
    if min(left,top)<0 or cw<k*3 or ch<k*3 or cw%k or ch%k or left+cw>w or top+ch>h:
        raise ValueError("invalid crop")
    nw,nh=cw//k,ch//k
    source=base64.b64decode(p["source"],validate=True)
    majority=base64.b64decode(p["majority"],validate=True)
    if len(source)!=4*w*h or len(majority)!=4*nw*nh or digest(source)!=p["sourceSha256"] or digest(majority)!=p["majoritySha256"]:
        raise ValueError("invalid source evidence")
    palette=p["palette"];marks=p["marks"]
    def hexcode(s,n):
        return isinstance(s,str) and len(s)==n+1 and s.startswith('#') and all(c in '0123456789abcdef' for c in s[1:])
    if not isinstance(palette,list) or not 1<=len(palette)<=256 or any(not hexcode(c,6) for c in palette) or len(set(palette))!=len(palette):
        raise ValueError("invalid approved palette")
    if not isinstance(marks,list) or not 1<=len(marks)<=4:
        raise ValueError("invalid marks")
    subject=[p["sourceSha256"],p["majoritySha256"],w,h,k,crop,palette,marks]
    if digest(json.dumps(subject,separators=(",",":")).encode())!=p["reviewSha256"]:
        raise ValueError("review hash mismatch")
    edits=[];seen=set()
    for mark in marks:
        if not isinstance(mark,list) or len(mark)!=3 or type(mark[0]) is not int or type(mark[1]) is not int or not hexcode(mark[2],8):
            raise ValueError("invalid mark")
        sx,sy,expected=mark
        if not left<=sx<left+cw or not top<=sy<top+ch:
            raise ValueError("reviewed sample outside crop")
        x,y=(sx-left)//k,(sy-top)//k
        if (x,y) in seen: raise ValueError("duplicate cell")
        seen.add((x,y))
        target=bytes.fromhex(expected[1:]);raw=source[4*(sy*w+sx):4*(sy*w+sx)+4]
        before=majority[4*(y*nw+x):4*(y*nw+x)+4]
        if raw!=target or before==target or target[3]!=255 or before[3]!=255 or '#'+target[:3].hex() not in palette or '#'+before[:3].hex() not in palette:
            raise ValueError("unreviewed, alpha or palette conflict")
        votes=Counter(source[4*(j*w+i):4*(j*w+i)+4] for j in range(top+y*k,top+(y+1)*k) for i in range(left+x*k,left+(x+1)*k))
        if any(c[3]!=255 for c in votes) or votes[before]*2<=k*k or not 2<=votes[target] or votes[target]*2>=k*k:
            raise ValueError("not an opaque strict majority/minority cell")
        edits.append([x,y,'#'+before.hex(),expected,votes[before],votes[target]])
    return {"operation":"reviewed-minority-rgb","reviewSha256":p["reviewSha256"],"edits":edits}

if __name__=="__main__":
    try:
        raw=sys.stdin.read(2_000_001)
        if len(raw)>2_000_000: raise ValueError("input too large")
        print(json.dumps(evidence(json.loads(raw)),separators=(",",":")))
    except (ValueError,TypeError,KeyError,OverflowError) as exc:
        print(str(exc),file=sys.stderr);sys.exit(2)
