"""Independent raw RGB(A) map material/mask/coordinate/edge/scene diff verification.
Usage: python check-final-proof.py <actual replay dir> <independent before atlas dir>
"""
import hashlib,io,itertools,json,sys,zipfile
from pathlib import Path
from PIL import Image
def sha(b):return hashlib.sha256(b).hexdigest()
def readpng(b):return Image.open(io.BytesIO(b)).convert('RGBA')
def crop(im,t):
 x=t['col']*32;y=t['row']*32
 return im.crop((x,y,x+32,y+32))
def verify(png,mapmeta,meta,atlas):
 im=Image.open(png).convert('RGBA')
 assert sha(png.read_bytes())==mapmeta['sha256']['png']
 assert sha(im.tobytes())==mapmeta['sha256']['rgba']
 assert sha(atlas.tobytes())==meta['sha256']['rgba']
 grid=mapmeta['grid'];h=len(grid);w=len(grid[0]);assert im.size==(32*w,32*h)
 byid={t['id']:t for t in meta['tiles']}
 tiles={id:crop(atlas,t).tobytes() for id,t in byid.items()}
 count=0
 for y in range(h):
  for x in range(w):
   id=mapmeta['cells'][y*w+x];t=byid[id]
   fg=grid[y][x]=='1'
   assert t['material']==meta['recipe']['foreground' if fg else 'background']
   raw=sum(1<<k for k,(dx,dy) in enumerate([(0,-1),(1,0),(0,1),(-1,0),(1,-1),(1,1),(-1,1),(-1,-1)]) if 0<=x+dx<w and 0<=y+dy<h and grid[y+dy][x+dx]=='1')
   mask=raw&15
   for owners,diag in [(3,16),(6,32),(12,64),(9,128)]:
    if raw&owners==owners:mask|=raw&diag
   assert t['mask']==(mask if fg else None)
   assert im.crop((x*32,y*32,(x+1)*32,(y+1)*32)).tobytes()==tiles[id]
   if x+1<w:
    assert im.crop(((x+1)*32-1,y*32,(x+1)*32,(y+1)*32)).tobytes()==im.crop(((x+1)*32,y*32,(x+1)*32+1,(y+1)*32)).tobytes()
    count+=32
   if y+1<h:
    assert im.crop((x*32,(y+1)*32-1,(x+1)*32,(y+1)*32)).tobytes()==im.crop((x*32,(y+1)*32,(x+1)*32,(y+1)*32+1)).tobytes()
    count+=32
 return im,count

root=Path(sys.argv[1]);olds=Path(sys.argv[2]);proof=json.load(open(root/'proof.json'))
summary={}
for name in ['desert','forest']:
 m=proof[name]
 assert m['before']['grid']==m['after']['grid']
 assert m['before']['cells']==m['after']['cells']
 old=json.load(open(olds/(name+'-tileset.json')))
 oldRaw=(olds/(name+'-atlas.png')).read_bytes()
 assert sha(oldRaw)==old['sha256']['png']==m['before']['atlasSha256']
 oldAtlas=readpng(oldRaw)
 with zipfile.ZipFile(root/(name+'-tileset.zip')) as z:
  new=json.loads(z.read('tileset.json'));newRaw=z.read('atlas.png');newAtlas=readpng(newRaw)
  assert sha(newRaw)==new['sha256']['png']==m['after']['atlasSha256']
  assert json.loads(z.read('map.json'))==m['after']
  assert z.read('preview.png')==(root/(name+'-after.png')).read_bytes()
  assert new['authored']==m['contract']
  tiled=json.loads(z.read('tiled.tmj'))
  assert tiled['layers'][0]['data']==[id+1 for id in m['after']['cells']]
  assert sha(z.read('source-atlas.png'))==new['authored']['sha256']['png']
 assert old['lookup']==new['lookup'];assert old['tiles']==new['tiles']
 # All full-material canonical and manual variant tiles exactly unchanged;
 # every actual active role/variant keeps identical four perimeter edges.
 byid={t['id']:t for t in new['tiles']}
 full=0
 for t in old['tiles']:
  a=crop(oldAtlas,t);b=crop(newAtlas,byid[t['id']])
  for box in [(0,0,32,1),(0,31,32,32),(0,0,1,32),(31,0,32,32)]:
   assert a.crop(box).tobytes()==b.crop(box).tobytes()
  if t['mask'] in (None,255):
   assert a.tobytes()==b.tobytes();full+=1
 a,n0=verify(root/(name+'-before.png'),m['before'],old,oldAtlas)
 b,n1=verify(root/(name+'-after.png'),m['after'],new,newAtlas)
 diff={i for i,(u,v) in enumerate(zip(a.getdata(),b.getdata())) if u!=v}
 assert len(diff)==m['changed']
 width=a.width;mw=m['after']['width']
 for idx in diff:
  tileIndex=(idx//width//32)*mw+idx%width//32
  assert byid[m['after']['cells'][tileIndex]]['mask'] not in (None,255)
 summary[name]={'cells':len(m['after']['cells']),'activeTiles':len(new['tiles']),'fullTilesExact':full,'mapChangedPixels':len(diff),'edgePixelJoinsBoth':n0+n1,'identicalCellIDs':True}
 if name=='desert':
  terrainChanged=diff
  oldScene=Image.open(root/'desert-scene-before.png').convert('RGBA');newScene=Image.open(root/'desert-scene-after.png').convert('RGBA')
  assert oldScene.size==newScene.size==a.size
  assert sha((root/'desert-scene-before.png').read_bytes())==proof['sceneBeforeSha']
  assert sha((root/'desert-scene-after.png').read_bytes())==proof['sceneAfterSha']
  sceneDiff={i for i,(u,v) in enumerate(zip(oldScene.getdata(),newScene.getdata())) if u!=v}
  assert sceneDiff<=terrainChanged and len(sceneDiff)==proof['sceneChangedPixels']
  desc=[]
  with zipfile.ZipFile(root/'desert-scene-godot.zip') as godot,zipfile.ZipFile(root/'desert-scene-phaser.zip') as phaser:
   for z,prefix in [(godot,''),(phaser,'assets/')]:
    assert z.read(prefix+'atlas.png')==newRaw
    assert json.loads(z.read(prefix+'map.json'))==m['after']
    assert json.loads(z.read(prefix+'tileset.json'))==new
    desc.append(json.loads(z.read(prefix+'scene.json')))
   assert desc[0]==desc[1] and len(desc[0]['props'])==15
   for i in range(15):
    assert godot.read(f'prop-{i}.png')==phaser.read(f'assets/prop-{i}.png')
  summary[name]['sceneChangedPixels']=len(sceneDiff)
  summary[name]['engineManifestParity']=True
 print(name,summary[name])
print('TOTAL observed joins both',sum(v['edgePixelJoinsBoth'] for v in summary.values()))
if len(sys.argv)>3:Path(sys.argv[3]).write_text(json.dumps(summary,indent=2))
