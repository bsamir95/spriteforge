"""Optional, bounded research detector. No drawing, external commands or ML."""
import base64,hashlib,json,sys
from collections import deque
def require(condition, message='invalid packet'):
    if not condition: raise ValueError(message)
def no_duplicates(pairs):
    obj={}
    for k,v in pairs:
        require(k not in obj,'duplicate JSON key')
        obj[k]=v
    return obj
def detect(p):
    require(type(p) is dict and set(p)=={'width','height','source','owner','guard','review','palette','from','to','inside','digest'})
    body={k:v for k,v in p.items() if k!='digest'}
    require(hashlib.sha256(json.dumps(body,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()==p['digest'],'review hash mismatch')
    w,h=p['width'],p['height']
    require(type(w) is int and type(h) is int and 0<w<=256 and 0<h<=256)
    require(p['from']=='#342a32' and p['to']=='#633e49' and p['inside']==['#94534d','#de9b70'],'unsupported material rule')
    palette=p['palette']
    require(type(palette) is list and len(palette)<=256 and all(type(x) is str and len(x)==7 and x[0]=='#' and all(c in '0123456789abcdef' for c in x[1:]) for x in palette))
    require(len(set(palette))==len(palette) and all(x in palette for x in [p['from'],p['to'],*p['inside']]),'invalid palette')
    s,o,guard,review=[base64.b64decode(p[k],validate=True) for k in ('source','owner','guard','review')]
    n=w*h
    require(len(s)==len(o)==n*4 and len(guard)==len(review)==n)
    require(all(base64.b64encode(b).decode()==p[k] for b,k in zip((s,o,guard,review),('source','owner','guard','review'))),'noncanonical evidence bytes')
    require(set(guard)<= {0,1} and set(review)<={0,1} and sum(review)<=32,'invalid review mask')
    def at(x,y): return y*w+x if 0<=x<w and 0<=y<h else -1
    def pix(d,i): return d[i*4:i*4+4] if i>=0 else bytes(4)
    def ns(i):
        x,y=i%w,i//w
        return [at(x-1,y),at(x,y-1),at(x+1,y),at(x,y+1)]
    exterior=set();todo=deque(i for i in range(n) if i%w in (0,w-1) or i//w in (0,h-1))
    while todo:
        i=todo.popleft()
        if i<0 or i in exterior or pix(s,i)[3]:continue
        exterior.add(i);todo.extend(ns(i))
    old=bytes.fromhex(p['from'][1:])+b'\xff'
    new=bytes.fromhex(p['to'][1:])+b'\xff'
    material={bytes.fromhex(c[1:])+b'\xff' for c in p['inside']}
    require(new!=old)
    def ext(i):return i<0 or i in exterior
    def good(i):
        if not review[i] or guard[i] or pix(s,i)!=old or pix(o,i)!=old:return False
        L,U,R,D=ns(i)
        return (ext(L) or ext(U)) and R>=0 and D>=0 and pix(s,R)[3]==255 and pix(s,D)[3]==255 and any(j>=0 and pix(s,j)==pix(o,j) and pix(o,j) in material for j in (R,D))
    points=[i for i in range(n) if good(i)]
    # Isolated one-pixel side highlights are not this operation: require
    # 8-connected candidates: at least one other independently eligible pixel.
    def cluster(i):
        x,y=i%w,i//w
        return sum(at(x+dx,y+dy) in pointset for dy in (-1,0,1) for dx in (-1,0,1) if dx or dy)>0
    pointset=set(points)
    return {'digest':p['digest'],'edits':[{'x':i%w,'y':i//w,'from':p['from'],'to':p['to']} for i in points if cluster(i)]}
if __name__=='__main__':
    try:
        raw=sys.stdin.read(1_000_001)
        require(len(raw)<=1_000_000,'input too large')
        print(json.dumps(detect(json.loads(raw,object_pairs_hook=no_duplicates)),separators=(',',':')))
    except (ValueError,TypeError,KeyError,OverflowError,RecursionError) as exc:
        print(str(exc),file=sys.stderr);sys.exit(2)
