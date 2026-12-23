from pathlib import Path
from PIL import Image
import json,sys,hashlib
m=json.loads(Path(sys.argv[1]).read_text()); palette=set(m['palette']);r={}
for g in m['groups']:
 base=Image.open(g['assets'][0]['path']).convert('RGBA');ba=base.getchannel('A')
 for a in g['assets']:
  p=Path(a['path']);im=Image.open(p).convert('RGBA');alpha=im.getchannel('A');bounds=alpha.getbbox()
  rgba=list(im.getdata()); vis=sum(v[3]>0 for v in rgba);opaque=sum(v[3]==255 for v in rgba);col={''.join(f'{c:02x}' for c in v[:3]) for v in rgba if v[3]}
  r[a['id']]={'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'size':list(im.size),'bounds':bounds,'visible':vis,'opaque':opaque,'semiAlpha':vis-opaque,'outOfPalette':sorted(col-palette)}
  def anchored_mask(img,pivot,mirror=False):
   ax=round(img.width*pivot[0]);ay=round(img.height*pivot[1])
   rgba=img.load()
   return {(ax-x if mirror else x-ax,y-ay) for y in range(img.height) for x in range(img.width) if rgba[x,y][3]==255}
  aa=anchored_mask(im,a['pivot']);bb=anchored_mask(base,g['assets'][0]['pivot']);flip=anchored_mask(base,g['assets'][0]['pivot'],True)
  r[a['id']].update({'opaqueMaskXorBase':len(aa^bb),'opaqueMaskXorMirror':len(aa^flip)})
print(json.dumps(r,indent=2))
