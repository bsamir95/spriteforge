"""Independent decoded atlas and metadata verification of the exported packs."""
import json,hashlib,zipfile,io
from pathlib import Path
from PIL import Image
p=Path(__file__).parent
audit=json.loads((p/'native-audit.json').read_text())
result=[]
for row in audit['cases']:
 proof=json.loads((p/(row['name']+'-proof.json')).read_text())
 assets=proof['assets']
 expected={(a['id'],f['index']):f for a in assets.values() for f in a['frames']}
 for engine,pack in proof['enginePacks'].items():
  path=p/pack['file'];assert hashlib.sha256(path.read_bytes()).hexdigest()==pack['hash']
  with zipfile.ZipFile(path) as z:
   atlas=Image.open(io.BytesIO(z.read('atlas.png'))).convert('RGBA')
   meta=json.loads(z.read('metadata.json'))
   clips=json.loads(z.read('animations.json'))
   checked=0;pixelMismatch=[]
   assert len(meta['frames'])==len(expected)
   keys=set()
   for f in meta['frames']:
    key=(f['id'],f['frame']);assert key not in keys;keys.add(key)
    x=expected[key];assert f['duration']==x['timeMs'];assert f.get('event')==x['event'];assert f['tag']==x['tag']
    assert f['anchor']==x['anchor'] and f['pivot']==x['pivot']
    for k in ('sockets','hitboxes','hurtboxes'):assert f.get(k)==x['game'].get(k)
    left,top,w,h=f['rect'];assert [w,h]==assets[f['id']]['canvas']
    actualhash=hashlib.sha256(atlas.crop((left,top,left+w,top+h)).tobytes()).hexdigest()
    if actualhash!=x['rawHash']:pixelMismatch.append({'id':f['id'],'frame':f['frame'],'expected':x['rawHash'],'actual':actualhash})
    checked+=1
   assert len(clips)==pack['clipCount'];seen=set()
   for c in clips:
    key=(c['assetId'],c['tag']);assert key not in seen;seen.add(key)
    v=assets[key[0]]['clips'][key[1]]
    assert c['direction']==v['direction'] and c['loop']==v['loop']
    assert [f['index']for f in c['frames']]==v['order']
    assert sum(f['ms']for f in c['frames'])==v['durationMs']
    for f in c['frames']:
     x=expected[(key[0],f['index'])]
     assert f['ms']==x['timeMs'] and f.get('event')==x['event']
     assert f['anchor']==x['anchor'] and f['pivot']==x['pivot']
     for k in ('sockets','hitboxes','hurtboxes'):assert f.get(k)==x['game'].get(k)
   result.append({'case':proof['name'],'engine':engine,'frameChecks':checked,'pixelMismatch':pixelMismatch,'metadataExact':True,'clipChecks':len(clips)})
   print(row['name'],engine,checked,'atlas frames',len(pixelMismatch),'RGB/alpha byte mismatches',len(clips),'clips')
summary={'packCount':len(result),'atlasFrameChecks':sum(r['frameChecks']for r in result),'atlasByteMismatchCount':sum(len(r['pixelMismatch'])for r in result),'clipChecks':sum(r['clipChecks']for r in result),'packs':result}
(p/'pack-proof.json').write_text(json.dumps(summary,indent=2)+'\n')
print({k:v for k,v in summary.items() if k!='packs'})
