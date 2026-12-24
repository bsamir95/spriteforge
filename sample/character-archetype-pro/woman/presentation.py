from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
p=Path(__file__).parent
dirs=['down','down-right','right','up-right','up','up-left','left','down-left']
labels=['Ön','Sağ-ön','Sağ','Sağ-arxa','Arxa','Sol-arxa','Sol','Sol-ön']
# Native frame pixels are the actual exported SpriteForge PNGs, nearest-neighbor
# scaling only in this review GIF. No animation synthesis or frame interpolation.
for scale in (1,4):
 frames=[]
 for j in range(8):
  out=Image.new('RGB',(4*36*scale,2*36*scale),(216,210,193))
  for i,d in enumerate(dirs):
   a=Image.open(p/f'{d}-walk-{j}.png').convert('RGBA').resize((32*scale,32*scale),Image.Resampling.NEAREST)
   out.paste(a,((i%4)*36*scale+2*scale,(i//4)*36*scale+2*scale),a)
  frames.append(out)
 f=p/f'woman-walk-{scale}x.gif'
 frames[0].save(f,save_all=True,append_images=frames[1:],duration=100,loop=0,disposal=2,optimize=False)
 check=Image.open(f)
 assert check.n_frames==8
 for j in range(check.n_frames):
  check.seek(j);assert check.info.get('duration')==100
