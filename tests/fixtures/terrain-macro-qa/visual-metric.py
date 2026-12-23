import argparse, json
from pathlib import Path
from collections import Counter
from PIL import Image
import numpy as np

def image(p):return np.asarray(Image.open(p).convert('RGB'),dtype=np.int16)
def rgb_dist(a,b):return np.sqrt(np.sum((a.astype(float)-b.astype(float))**2,axis=-1))
def base(a):
    z,n=np.unique(a.reshape(-1,3),axis=0,return_counts=True)
    return z[n.argmax()]
def pct(v):
    return round(100*float(np.mean(v)),2) if len(v) else None
def stats(a,within=None,bg=None):
    if within is None:within=np.ones(a.shape[:2],dtype=bool)
    if bg is None:bg=base(a[within])
    ds=rgb_dist(a,bg)
    ey=(within[1:] & within[:-1]);ex=(within[:,1:] & within[:,:-1])
    edges=np.r_[rgb_dist(a[1:],a[:-1])[ey],rgb_dist(a[:,1:],a[:,:-1])[ex]]
    return dict(base=bg.tolist(),pixels=int(within.sum()),quiet15=pct(ds[within]<=15),high25=pct(ds[within]>25),edge25=pct(edges>25))
def erode(a,r=3):
    out=a.copy()
    for _ in range(r):
      p=np.pad(out,1,constant_values=False)
      out=p[1:-1,1:-1]&p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:]
    return out
def runs(rows):
    lengths=[]
    for r in rows:
      d=np.diff(np.r_[False,r,False].astype(np.int8));lengths.extend(np.flatnonzero(d==-1)-np.flatnonzero(d==1))
    return np.array(lengths)
def contour(mask):
    xr=runs(mask[1:]!=mask[:-1]);yr=runs((mask[:,1:]!=mask[:,:-1]).T);r=np.r_[xr,yr]
    return dict(edges=int(r.sum()),runs=int(len(r)),maxRun=int(r.max()),p95Run=round(float(np.quantile(r,.95)),1),edgePctRuns24=round(100*r[r>=24].sum()/r.sum(),2))
def pattern(a,m,bg):
    # Binary high-contrast marks overlap on repeated tile lag among same
    # material interior. Random/disjoint distributions should have lower
    # Jaccard; motif cadence still requires visual native inspection.
    high=rgb_dist(a,bg)>25; scores={}
    for k in (8,16,32,64):
      inter=union=0
      for m1,m2,h1,h2 in [(m[k:],m[:-k],high[k:],high[:-k]),(m[:,k:],m[:,:-k],high[:,k:],high[:,:-k])]:
        p=m1&m2;inter+=(p&h1&h2).sum();union+=(p&(h1|h2)).sum()
      scores[str(k)]=round(100*int(inter)/int(union),2) if union else None
    return scores

ap=argparse.ArgumentParser()
ap.add_argument('--grass',nargs='+',required=True);ap.add_argument('--path',nargs='+',required=True);ap.add_argument('--maps',nargs='*',default=[])
args=ap.parse_args()
pal={};bgs={};out={'tiles':{},'maps':{}}
for role,files in (('grass',args.grass),('path',args.path)):
    i=[image(f) for f in files]
    pal[role]=set(tuple(v) for x in i for v in x.reshape(-1,3))
    bgs[role]=base(np.concatenate(i,axis=0))
    for f,a in zip(files,i):out['tiles'][Path(f).name]=stats(a,bg=bgs[role])
if pal['grass']&pal['path']: raise ValueError('Cannot classify material masks because tile palettes overlap; use supplied masks instead')
for f in args.maps:
    a=image(f);all_mask=np.zeros(a.shape[:2],dtype=bool);o={}
    for role in ('grass','path'):
        m=np.zeros(a.shape[:2],dtype=bool)
        for c in pal[role]:m |= np.all(a==c,axis=2)
        all_mask |= m
        if role=='path':o['contour']=contour(m)
        interior=erode(m)
        o[role]=stats(a,interior,bgs[role])
        o[role]['highMarkJaccardLag']=pattern(a,interior,bgs[role])
    o['unknownPalettePixels']=int((~all_mask).sum())
    out['maps'][Path(f).name]=o
print(json.dumps(out,indent=2))
