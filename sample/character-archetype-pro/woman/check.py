from pathlib import Path
from PIL import Image
import io, json, hashlib, zipfile
p=Path(__file__).parent
proof=json.loads((p/'proof.json').read_text())
sha=lambda file:hashlib.sha256(file.read_bytes()).hexdigest()
assert sha(p/'woman.spriteforge')==proof['projectHash']
assert sha(p/'../../character-stylized-walk-pro/art/styled-walk.spriteforge')==proof['oldSourceHash']
assert proof['sourceProtected'] and proof['portableReopenExact']
assert len(proof['records'])==8
frames=0;planted=0;visible=0;drift=0;comparisons=0
for d,r in proof['records'].items():
 assert len(r['layers'])==20 and len(r['bindings'])==20
 vis={l['name']:l['visible'] for l in r['layers']}
 assert vis['Hair'] and vis['Bag'] and not vis['Hat'] and not vis['Hair Copper Bob'] and not vis['Hair Ash Braid']
 assert len(r['frames'])==9 and len(r['hatProof'])==9 and r['bagToggleVerified']
 assert set(r['modulePadding'])=={'Hair','Hair Copper Bob','Hair Ash Braid','Hat','Bag'} and all(len(v)==9 and all(x['padding']>=1 for x in v) for v in r['modulePadding'].values())
 assert set(r['hairProof'])=={'Hair Copper Bob','Hair Ash Braid'} and all(len(v)==9 for v in r['hairProof'].values())
 assert len({f['hash'] for f in r['frames'][1:]})==8
 prev={};face=None
 for f in r['frames']:
  name=f'{d}-idle.png' if f['tag']=='idle' else f'{d}-walk-{f["position"]}.png'
  assert sha(p/name)==f['hash'];im=Image.open(p/name).convert('RGBA');assert im.size==(32,32)
  frames+=1
  if f['tag']=='idle':continue
  assert len(f['connected'])==1 and not f['clipped']
  head=f['pose']['head'];markers={k:(v['native'][0]-head[0],v['native'][1]-head[1]) for k,v in f['headMarkers'].items()}
  if face is None:face=markers
  assert face==markers
  expected=2 if d=='down' or d.startswith('down-') else 1 if d in ('right','left') else 0
  eyes=[v for k,v in f['headMarkers'].items() if k.endswith('eye')];assert len(eyes)==expected
  for v in eyes:assert im.getpixel(tuple(v['native']))[:3]==tuple(bytes.fromhex(v['color'][1:]))
  for side,c in f['sole'].items():
   if c['planted']:
    planted+=1
    if c['visible']:
     visible+=1
     if side in prev:
      a,b=prev[side],c['nativeWorld'];drift=max(drift,((a[0]-b[0])**2+(a[1]-b[1])**2)**.5);comparisons+=1
     prev[side]=c['nativeWorld']
    else:prev.pop(side,None)
   else:prev.pop(side,None)
assert frames==72
with zipfile.ZipFile(p/'woman-directional.zip') as z:
 sheet=Image.open(io.BytesIO(z.read('sheet.png'))).convert('RGBA')
 meta=json.loads(z.read('animations.json'))
 assert len(meta['directions'])==8 and len(meta['frames'])==72
 for f in meta['frames']:
  x,y,w,h=f['rect'];img=sheet.crop((x,y,x+w,y+h))
  name=f'{f["direction"]}-idle.png' if f['tag']=='idle' else f'{f["direction"]}-walk-{f["index"]-1}.png'
  assert img.tobytes()==Image.open(p/name).convert('RGBA').tobytes()
for scale in [1,4]:
 im=Image.open(p/f'woman-walk-{scale}x.gif');assert im.n_frames==8
 for i in range(im.n_frames):im.seek(i);assert im.info['duration']==100
result={'nativeFrames':frames,'atlasExactFrames':72,'visiblePlanted':visible,'allPlanted':planted,'unknownPlanted':planted-visible,'maxAdjacentVisibleDrift':drift,'adjacentVisibleComparisons':comparisons,'hairAlternativeToggleFrames':144,'actualPaddedModuleFrames':360,'minimumModulePadding':min(x['padding'] for r in proof['records'].values() for v in r['modulePadding'].values() for x in v),'hatToggleFrames':72,'bagToggleFrames':72,'rigidFaceMarkers':True,'gifFrames':8,'gifDurationMs':800}
(p/'qa.json').write_text(json.dumps(result,indent=2)+'\n')
print(result)
