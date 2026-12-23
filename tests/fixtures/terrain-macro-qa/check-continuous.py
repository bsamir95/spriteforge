"""Verify actual path export independently: no application functions imported."""
import argparse,hashlib,io,json,zipfile,base64,importlib.util
from pathlib import Path
from PIL import Image
import numpy as np
from scipy import ndimage as ndi
spec=importlib.util.spec_from_file_location('fine_grid',Path(__file__).with_name('fine-grid.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
a=argparse.ArgumentParser();a.add_argument('out',type=Path);a.add_argument('sources',type=Path);a.add_argument('--selected',type=int,default=1);args=a.parse_args();out=args.out
recipe=json.loads(Path(__file__).with_name('common-route.json').read_text());field,points=m.distance_field(recipe);ideal=field>=0
result={}
def decode(b):return np.asarray(Image.open(io.BytesIO(b)).convert('RGBA'))
sha=lambda b:hashlib.sha256(b).hexdigest()
sources={r:[decode((args.sources/f'quiet-{kind}-{v}.png').read_bytes()) for v in 'abc'] for r,kind in [('foreground','track'),('background','meadow')]}
for strength in range(3):
 with zipfile.ZipFile(out/f'continuous-actual-{strength}.zip') as z:
  assert set(z.namelist())=={'ground.png','path.png','composite.png','path.json'}
  meta=json.loads(z.read('path.json'))
  raw={k:z.read(k+'.png') for k in ['ground','path','composite']}
  layers={k:decode(b) for k,b in raw.items()}
  assert all(img.shape==(448,640,4) for img in layers.values())
  for k,b in raw.items():assert sha(b)==meta['layerHashes'][k]
  assert raw['composite']==(out/f'continuous-actual-{strength}.png').read_bytes()
  ground,path,composite=(layers[k] for k in ['ground','path','composite'])
  alpha=path[:,:,3];bits=alpha>0
  assert np.all((alpha==0)|(alpha==255));assert np.all(ground[:,:,3]==255);assert np.all(composite[:,:,3]==255)
  expected=np.where(bits[:,:,None],path,ground);assert np.array_equal(composite,expected)
  for role,family in sources.items():
   files=[meta['baseTiles'][role+'Png'],*meta['baseTiles'][role+'VariantPngs']]
   assert len(files)==len(family)
   for i,b64 in enumerate(files):
    b=base64.b64decode(b64);assert sha(b)==meta['sourceHashes'][role][i];assert np.array_equal(decode(b),family[i])
  # Native pixel coordinates retained; every world 32px region ground is one original tile.
  # Visible track pixels in each region also all match one source variant (no contact enabled in these proofs).
  for y in range(0,448,32):
   for x in range(0,640,32):
    g=ground[y:y+32,x:x+32];p=path[y:y+32,x:x+32];b=bits[y:y+32,x:x+32]
    assert any(np.array_equal(g,t) for t in sources['background'])
    assert any(np.array_equal(p[b],t[b]) for t in sources['foreground'])
  if strength==0:
   assert np.array_equal(bits,ideal)
   assert np.array_equal(composite,np.asarray(Image.open(out/'ideal-same-art.png').convert('RGBA')))
  # Independently reject equal-count component swaps/merges: every old/new component must overlap exactly one counterpart.
  for polarity in (False,True):
   old,n=ndi.label(ideal==polarity);new,k=ndi.label(bits==polarity)
   assert n==k
   overlap=np.unique(np.stack((old[(old>0)&(new>0)],new[(old>0)&(new>0)]),axis=1),axis=0)
   assert overlap.shape==(n,2) and len(np.unique(overlap[:,0]))==n and len(np.unique(overlap[:,1]))==n
  assert np.all(np.abs(field[bits!=ideal])<=strength+1e-6)
  stats=m.stats(bits,ideal,field,points)
  assert stats['components4']==1;assert stats['backgroundComponents4']==m.stats(ideal,ideal,field,points)['backgroundComponents4']
  stats.update(dict(edgeStrengthApplied=meta['validation']['edgeStrengthApplied'],compositeSha=sha(raw['composite']),pathSha=sha(raw['path']),changedFromIdeal=int(np.count_nonzero(bits!=ideal))))
  result[strength]=stats
  Image.fromarray(alpha).save(out/f'continuous-actual-{strength}-mask.png')
(out/'continuous-independent-results.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
# Actual 1x comparison crops. World-aligned texture isolation panel, no resizing.
box=(120,110,600,446);w,h=480,336
sheet=Image.new('RGB',(w*2,h*2))
for idx,name in enumerate(['grid32-coverage15-actual-organic','grid32-coverage15-actual-organic-same-art','grid16-coverage15-same-art',f'continuous-actual-{args.selected}']):
 img=Image.open(out/(name+'.png')).convert('RGB');sheet.paste(img.crop(box),((idx%2)*w,(idx//2)*h))
sheet.save(out/'actual-comparison-native.png')
