"""Experimental native-pixel geometry: no production TileMap API or 16px atlas."""
import argparse,json,math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from collections import defaultdict

def smooth(nodes,passes=3):
 p=np.array([[n['x'],n['y'],n['width']/2] for n in nodes])
 for _ in range(passes):
  a,b=p[:-1],p[1:]
  p=np.vstack((p[0], np.stack((.75*a+.25*b,.25*a+.75*b),axis=1).reshape(-1,3),p[-1]))
 return p
def distance_field(spec):
 w,h=spec['width'],spec['height']; yy,xx=np.mgrid[:h,:w];xx=xx+.5;yy=yy+.5
 field=np.full((h,w),-1e6)
 points=[smooth(p) for p in spec['paths']]
 for p in points:
  for a,b in zip(p,p[1:]):
   dx,dy,dr=b-a
   k=np.clip(((xx-a[0])*dx+(yy-a[1])*dy)/(dx*dx+dy*dy),0,1)
   field=np.maximum(field,a[2]+dr*k-np.hypot(xx-(a[0]+dx*k),yy-(a[1]+dy*k)))
 return field,points
DIRS=[(0,-1),(1,0),(0,1),(-1,0),(1,-1),(1,1),(-1,1),(-1,-1)]
def blob_mask(grid,x,y):
 h,w=grid.shape
 raw=sum(1<<i for i,(dx,dy) in enumerate(DIRS) if 0<=x+dx<w and 0<=y+dy<h and grid[y+dy,x+dx])
 m=raw&15
 for i in range(4):
  if m&(1<<i) and m&(1<<((i+1)%4)):m|=raw&(16<<i)
 return m
def rounded(m,s):
 y,x=np.mgrid[:s,:s];edge=[y,s-1-x,s-1-y,x]
 inset=max(1.5,s*.22);radius=s*.21
 distance=np.full((s,s),float(s))
 for k in range(4):
  n=(k+1)%4;a,b=edge[k],edge[n]; side=m&(1<<k);other=m&(1<<n)
  if not side:distance=np.minimum(distance,a-inset)
  if not side and not other:
   c=inset+radius;distance=np.minimum(distance,radius-np.hypot(np.maximum(0,c-a),np.maximum(0,c-b)))
  if side and other and not m&(16<<k):distance=np.minimum(distance,np.hypot(a,b)-inset)
 return distance>=0
def geometry(field,s,coverage=None):
 h,w=field.shape
 # sample true cell center without scaling texture; even grids use mean of 4 pixels for center.
 e=s//2
 grid=(field[e-1::s,e-1::s]+field[e::s,e-1::s]+field[e-1::s,e::s]+field[e::s,e::s])/4>=0
 if coverage is not None:grid=(field>=0).reshape(h//s,s,w//s,s).mean((1,3))>=coverage
 bits=np.zeros_like(field,dtype=bool)
 for y,x in zip(*np.nonzero(grid)):bits[y*s:(y+1)*s,x*s:(x+1)*s]=rounded(blob_mask(grid,x,y),s)
 return grid,bits
def runs(mask):
 runs=[]
 for a in [mask[:,1:]!=mask[:,:-1],(mask[1:,:]!=mask[:-1,:]).T]:
  for col in a.T:
   r=np.diff(np.r_[False,col,False].astype(int))
   runs.extend((np.flatnonzero(r==-1)-np.flatnonzero(r==1)).tolist())
 return np.array(runs)
def stats(mask,ideal,field,points):
 a=runs(mask);delta=mask!=ideal
 boundary=mask^ndi.binary_erosion(mask); ref=ideal^ndi.binary_erosion(ideal)
 err=ndi.distance_transform_edt(~ref)[boundary]
 rev=ndi.distance_transform_edt(~boundary)[ref]
 # sample path centerlines at <=0.5px spacings; no disconnected components/connectivity assumption.
 covered=[]
 for p in points:
  for a0,b0 in zip(p,p[1:]):
   n=math.ceil(np.hypot(*(b0[:2]-a0[:2]))*2)
   q=np.linspace(a0,b0,max(2,n+1))
   covered.extend(mask[q[:,1].astype(int),q[:,0].astype(int)])
 # area symmetric diff and normalized shape overlap vs true hand-authored width.
 return dict(area=int(mask.sum()),idealArea=int(ideal.sum()),symmetricDiff=int(delta.sum()),iou=round((mask&ideal).sum()/(mask|ideal).sum(),5),components4=ndi.label(mask)[1],backgroundComponents4=ndi.label(~mask)[1],centerlinePct=round(100*np.mean(covered),3),contourEdges=int(a.sum()),longestAxisRun=int(a.max()),longAxisShare=round(100*a[a>=12].sum()/a.sum(),2),boundaryMeanError=round((err.mean()+rev.mean())/2,3),boundaryP95Error=round(max(np.percentile(err,95),np.percentile(rev,95)),3),boundaryMaxError=round(max(err.max(),rev.max()),3))
def emit_mask(out,name,bits):
 Image.fromarray(bits.astype('uint8')*255).save(out/(name+'-mask.png'))
def main():
 p=argparse.ArgumentParser();p.add_argument('out',type=Path);p.add_argument('--spec',type=Path,default=Path(__file__).with_name('common-route.json'));p.add_argument('--actual-mask',type=Path)
 args=p.parse_args();out=args.out;out.mkdir(parents=True,exist_ok=True);spec=json.loads(args.spec.read_text());field,points=distance_field(spec);ideal=field>=0
 metrics={}
 for s,coverage in [(32,None),(16,None),(32,.15),(16,.15)]:
  grid,bits=geometry(field,s,coverage);name=f'grid{s}'+('-coverage15' if coverage is not None else '')
  (out/(name+'.json')).write_text(json.dumps([''.join('1' if x else '0' for x in row) for row in grid]))
  emit_mask(out,name,bits);metrics[name]=stats(bits,ideal,field,points)
 emit_mask(out,'ideal',ideal);metrics['continuousIdeal']=stats(ideal,ideal,field,points)
 for name in ['grid32-actual-organic','grid32-coverage15-actual-organic']:
  fn=out/(name+'-mask.png')
  if fn.exists():metrics[name]=stats(np.asarray(Image.open(fn).convert('L'))>0,ideal,field,points)
 if args.actual_mask:
  bits=np.asarray(Image.open(args.actual_mask).convert('L'))>0
  metrics['continuousActual']=stats(bits,ideal,field,points)
 (out/'geometry-metrics.json').write_text(json.dumps(metrics,indent=2)+'\n')
 print(json.dumps(metrics,indent=2))
if __name__=='__main__':main()
