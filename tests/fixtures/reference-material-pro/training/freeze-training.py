import json,hashlib,shutil
from pathlib import Path
base=Path(__file__).resolve().parents[2]
out=Path(__file__).parent
# Prior authored sources only; none of the material-f/material-g heldouts.
rows=[
 ('cabin','reference-vision-holdouts/sprite-a.png','reference-vision-holdouts/sprite-a.json',{'wood':['wall','door'],'glass':['glass'],'other':['stone']}),
 ('clock','reference-vision-holdouts/sprite-b.png','reference-vision-holdouts/sprite-b.json',{'wood':['case'],'metal':['dialrim','lever','pendulum'],'glass':['glass']}),
 ('tree','reference-vision-holdouts/sprite-c.png','reference-vision-holdouts/sprite-c.json',{'wood':['trunk'],'other':['foliage']}),
 ('telescope','reference-blind2/holdout-d.png','reference-blind2/holdout-d.json',{'wood':['tripod','rearleg'],'metal':['tube','rim','eyepiece','mount'],'glass':['lens']}),
 ('terrarium','reference-blind2/holdout-e.png','reference-blind2/holdout-e.json',{'wood':['base'],'metal':['frame'],'glass':['glass'],'other':['soil']}),
 ('brazier','reference-holdout-brazier/source.png','reference-holdout-brazier/truth.json',{'wood':['stand'],'metal':['bowl','handle'],'other':['coal']}),
]
def rects(mask,w,h):
 result=[]
 for y in range(h):
  x=0
  while x<w:
   if not mask[y*w+x]:x+=1;continue
   x0=x
   while x<w and mask[y*w+x]:x+=1
   old=next((r for r in result if r[0]==x0 and r[2]==x-x0 and r[1]+r[3]==y),None)
   if old:old[3]+=1
   else:result.append([x0,y,x-x0,1])
 return result
manifest=[]
for name,img,meta,labels in rows:
 src=base/img;truth=json.loads((base/meta).read_text())
 w=truth.get('W',truth.get('width'));h=truth.get('H',truth.get('height'))
 dst=out/(name+'.png')
 shutil.copyfile(src,dst)
 samples=[]
 for material,owners in labels.items():
  mask=[o in owners for o in truth['owner']]
  # Preserve authored visible ownership and textural context; no heldout identities.
  samples.append({'material':material,'owners':owners,'pixels':sum(mask),'rectangles':rects(mask,w,h)})
 manifest.append({'origin':name,'source':dst.name,'sha256':hashlib.sha256(dst.read_bytes()).hexdigest(),'samples':samples})
(out/'reviewed-training.json').write_text(json.dumps(manifest,indent=2))
for row in manifest:print(row['origin'],[(s['material'],s['pixels']) for s in row['samples']])
