"""Independent read-only PNG/mask/weather geometry diagnostics, not art scoring."""
from pathlib import Path
import json,hashlib,base64,sys
from PIL import Image
import numpy as np
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('sample/building-weather-depth/proof')
proof=json.loads((root/'proof.json').read_text())
scene=json.loads((root/'scene-proof.json').read_text())
def load(file,sha=None):
    path=root/file
    if sha: assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
    return np.array(Image.open(path).convert('RGBA'))
dry=load('dry.png',proof['dryHash']);snow=load('snow.png',proof['snowHash'])
assert dry.shape==snow.shape==(96,96,4)
masks=[]
for i,layer in enumerate(proof['weatherLayers']):
    rgba=load(f'snow-layer-{i}.png',layer['hash']);alpha=rgba[:,:,3]
    assert set(np.unique(alpha))=={0,255}
    mask=alpha>0
    assert int(mask.sum())==layer['opaque']
    assert not (mask[0,:].any() or mask[-1,:].any() or mask[:,0].any() or mask[:,-1].any())
    masks.append(mask)
union=np.logical_or.reduce(masks)
changed=np.any(dry!=snow,axis=2)
assert int(changed.sum())==proof['changedPixels'] and not (changed&~union).any()
src=Path(__file__).resolve().parent.parent/'asset-production-pro'/'pilot2'/'willow-market.spriteforge'
raw=src.read_bytes();assert hashlib.sha256(raw).hexdigest()==proof['sourceSha']
source=json.loads(raw);asset=source['project']['assets'][proof['sourceId']]
roof=next(l for l in asset['layers'] if l['name']=='Warm shingled roof')
roofmask=np.frombuffer(base64.b64decode(source['blobs'][roof['pixels']]),dtype=np.uint8).reshape(96,96,4)[:,:,3]>0
outside=np.argwhere(masks[1]&~roofmask)
assert [[int(x),int(y)] for y,x in outside]==proof['ridgeOverhang']
assert not (masks[2]&~masks[1]).any()
assert not masks[0][80:91,31:54].any(), 'door approach'
a=load('scene-dry-1x.png',scene['dryHash']);b=load('scene-snow-1x.png',scene['snowHash'])
d=np.any(a!=b,axis=2);box=scene['houseBox'];area=np.zeros(d.shape,dtype=bool)
area[box['y']:box['y']+box['h'],box['x']:box['x']+box['w']]=True
assert not (d&~area).any() and int(d.sum())==scene['changedPixelsOnlyInsideHouse']
(root/'python-proof.json').write_text(json.dumps({'binaryWeatherLayers':len(masks),'sourceRoofPixels':int(roofmask.sum()),'roofSnowPixels':int(masks[1].sum()),'ridgeOverhangOnly':proof['ridgeOverhang'],'leeShadeOnSnowOnly':True,'doorApproachClear':True,'changedHousePixels':int(changed.sum()),'changedActualScenePixels':int(d.sum()),'outsideWeatherOrSceneHouse':0,'scope':'independent actual PNG geometry/alpha verification, not artistic quality'},indent=2)+'\n')
print('PASS independent PNG masks and actual native scene pixel confinement')
