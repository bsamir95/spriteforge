"""Independent comparison of native exported atlas/map bytes and material seams.
Usage: python check-proof.py <proof output dir> <legacy tileset ZIP>
"""
import hashlib,json,sys,zipfile,io
from pathlib import Path
from PIL import Image
from repetition import metrics

def sha(b):return hashlib.sha256(b).hexdigest()
def verify(png,mapmeta,meta,atlas):
 im=Image.open(png).convert('RGBA')
 assert sha(png.read_bytes())==mapmeta['sha256']['png']
 assert sha(im.tobytes())==mapmeta['sha256']['rgba']
 assert sha(atlas.tobytes())==meta['sha256']['rgba']
 grid=mapmeta['grid'];h=len(grid);w=len(grid[0]);assert im.size==(32*w,32*h)
 byid={t['id']:t for t in meta['tiles']}
 tiles={id:atlas.crop((t['col']*32,t['row']*32,(t['col']+1)*32,(t['row']+1)*32)).tobytes() for id,t in byid.items()}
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

root=Path(sys.argv[1]);proof=json.load(open(root/'proof.json'))
def package(f):
 with zipfile.ZipFile(f) as z:
  raw=z.read('atlas.png');meta=json.loads(z.read('tileset.json'))
  assert sha(raw)==meta['sha256']['png']
  return meta,Image.open(io.BytesIO(raw)).convert('RGBA')
old,oldatlas=package(sys.argv[2]);new,newatlas=package(root/'varied-tileset.zip')
report={}
for label,m in proof['mappings'].items():
 assert m['before']['grid']==m['after']['grid']
 assert m['before']['atlasSha256']==old['sha256']['png']
 assert m['after']['atlasSha256']==new['sha256']['png']
 assert m['tileset']==new
 im0,n0=verify(root/(label+'-before.png'),m['before'],old,oldatlas)
 im1,n1=verify(root/(label+'-after.png'),m['after'],new,newatlas)
 report[label]={'width':m['before']['width'],'height':m['before']['height'],'edgePixelJoinsBoth':n0+n1,
  'before':metrics(im0,m['before']['grid']),'after':metrics(im1,m['after']['grid'])}
 print(label,'reconstructed each native cell byte-exact and correct material/mask;',n0+n1,'edge pixel joins exact')
for name,m in report.items():
 print(name)
 for mat,oldvals in m['before'].items():
  newvals=m['after'][mat];print(' ',mat,'N',oldvals['interiorCells'],'patterns',oldvals['uniquePatterns'],'→',newvals['uniquePatterns'],'cardinal exact',oldvals['cardinal']['exactPct'],'→',newvals['cardinal']['exactPct'],'near≤3%',oldvals['cardinal']['near3Pct'],'→',newvals['cardinal']['near3Pct'],'mean changed',oldvals['cardinal']['meanChangedPct'],'→',newvals['cardinal']['meanChangedPct'],'min tile variant diff',newvals['distinctPatternMinChangedPct'],'lag2/3/4',[(k,v['exactPct']) for k,v in newvals['lag'].items() if v])
if len(sys.argv)>3: Path(sys.argv[3]).write_text(json.dumps(report,indent=2))
print('TOTAL observed edge pixel joins both before+after',sum(m['edgePixelJoinsBoth'] for m in report.values()))
