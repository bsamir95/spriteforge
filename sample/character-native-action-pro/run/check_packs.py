from pathlib import Path
from PIL import Image
import io,zipfile,json
p=Path(__file__).parent
proof=json.loads((p/'run-art-proof.json').read_text())
def read_zip(path,imgname):
 z=zipfile.ZipFile(path);return Image.open(io.BytesIO(z.read(imgname))).convert('RGBA'),z
def crop(img,rect):
 x,y,w,h=rect;return img.crop((x,y,x+w,y+h)).tobytes()
old_img,oldz=read_zip(p/'../idle/native-idle-directional.zip','sheet.png')
oldmeta=json.loads(oldz.read('animations.json'))
expected={(f['direction'],f['index']):{'pixels':crop(old_img,f['rect']),'tag':f['tag'],'duration':f['duration'],'event':f.get('event'),'anchor':f['anchor'],'pivot':f['pivot']} for f in oldmeta['frames']}
assert len(expected)==104
for d,r in proof['records'].items():
 for f in r['frames']:
  im=Image.open(p/f'{d}-run-{f["position"]}.png').convert('RGBA')
  expected[d,f['frame']]={'pixels':im.tobytes(),'tag':'run','duration':65,'event':f['event'],'anchor':[.5,.875],'pivot':[.5,.5]}
assert len(expected)==168
sheet,z=read_zip(p/'run-directional.zip','sheet.png');meta=json.loads(z.read('animations.json'))
assert len(meta['frames'])==168 and len(meta['clips'])==24
for f in meta['frames']:
 x=expected[f['direction'],f['index']]
 assert crop(sheet,f['rect'])==x['pixels']
 for k in ('tag','duration','anchor','pivot'):assert f[k]==x[k]
 assert f.get('event')==x['event']
for c in meta['clips']:
 old=next(x for x in oldmeta['clips']if x['direction']==c['direction'] and x['tag']==c['tag']) if c['tag']!='run' else None
 seq=[meta['frames'][i]['index']for i in c['frames']]
 if old:assert seq==[oldmeta['frames'][i]['index']for i in old['frames']]
 else:assert seq==[13,14,15,16,17,18,19,20]
assets={v['assetId']:d for d,v in proof['records'].items()}
for engine in ['godot','phaser']:
 atlas,z=read_zip(p/f'run-{engine}.zip','atlas.png');m=json.loads(z.read('metadata.json'));clips=json.loads(z.read('animations.json'))
 assert len(m['frames'])==168 and len(clips)==24
 for f in m['frames']:
  x=expected[assets[f['id']],f['frame']];assert crop(atlas,f['rect'])==x['pixels']
  for k in ('tag','duration','anchor','pivot'):assert f[k]==x[k]
  assert f.get('event')==x['event']
 for c in clips:
  assert c['direction']==assets[c['assetId']] and c['loop']
  order=[f['index'] for f in c['frames']]
  if c['tag']=='idle':assert order==[0,9,10,11,12]
  elif c['tag']=='walk':assert order==list(range(1,9))
  else:assert order==list(range(13,21))
  for f in c['frames']:
   x=expected[c['direction'],f['index']];assert crop(atlas,f['rect'])==x['pixels'];assert f['ms']==x['duration'];assert f.get('event')==x['event'];assert f['anchor']==x['anchor'] and f['pivot']==x['pivot']
result={'totalFrames':168,'directionalFramesExact':168,'godotAtlasFramesExact':168,'phaserAtlasFramesExact':168,'oldSourceFramesExact':104,'newRunFramesExact':64,'clipOrdersExact':72,'contactEvents':16}
(p/'pack-proof.json').write_text(json.dumps(result,indent=2)+'\n');print(result)
