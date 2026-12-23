import json,math,sys
from itertools import combinations
p=json.load(open(sys.argv[1]))
grid=p['grid'];scene=p['initial'];snap=list(scene['props']);initial=snap[:]
def boxes(p):
 f=p.get('collisionFootprints') or ([dict(p['collision'],dx=0,dy=0)] if p.get('collision') else [])
 return [(p['x']+r['dx']-r['width']/2,p['y']+r['dy']-r['height']/2,p['x']+r['dx']+r['width']/2,p['y']+r['dy']+r['height']/2) for r in f]
def intersects(a,b):return a[0]<b[2] and a[2]>b[0] and a[1]<b[3] and a[3]>b[1]
def segdist2(p,a,b):
 ux,uy=b[0]-a[0],b[1]-a[1];vx,vy=p[0]-a[0],p[1]-a[1]; t=max(0,min(1,(vx*ux+vy*uy)/(ux*ux+uy*uy))) if ux or uy else 0
 return (vx-t*ux)**2+(vy-t*uy)**2
for rec in p['records']:
 a=rec['args'];m=rec['metrics'];before=snap[:]
 assert m['placed']==len(m['added']) and m['unplaced']==m['requested']-m['placed']
 assert m['attempts']<=m['attemptLimit'] and m['attemptLimit']<=8192
 mem={q['assetId']:q for q in a['members']};pts=a['points'];cells={tuple(v) for v in a.get('allowedCells',[]) };terr=set(a.get('allowedTerrain',[]))
 def allowed(cx,cy):
  assert 0<=cy<len(grid) and 0<=cx<len(grid[0]);assert (cx,cy)!=tuple(scene['spawn']);assert [cx,cy] not in scene.get('blocked',[])
  if cells:assert (cx,cy) in cells
  if terr:assert grid[cy][cx] in terr
 for q in m['added']:
  asset=mem[q['assetId']]; assert q['index']==len(snap)
  for key in ['anchor','collision','collisionFootprints']:assert asset.get(key)==q.get(key)
  x,y=q['x'],q['y']; allowed(x//32,y//32)
  assert min(segdist2((x,y),u,v) for u,v in zip(pts,pts[1:] or pts))<=a['radius']**2+1e-8
  assert all((x-z['x'])**2+(y-z['y'])**2>=a['minSpacing']**2 for z in snap)
  for b in boxes(q):
   for cy in range(math.floor(b[1]/32),math.ceil(b[3]/32)):
    for cx in range(math.floor(b[0]/32),math.ceil(b[2]/32)):allowed(cx,cy)
   assert all(not intersects(b,c) for z in snap for c in boxes(z))
  snap.append({k:v for k,v in q.items() if k!='index'})
 assert m['scene']['props']==snap
 print(rec['name'],m['placed'],'/',m['requested'],'attempts',m['attempts'])
final=p['final'];print(final.keys())
assert final['props']==snap
print('TOTAL',len(snap)-len(initial),'added; exact unchanged prefix, valid brush distance, spacing, no forbidden cells, no collision overlap; all final props match')
