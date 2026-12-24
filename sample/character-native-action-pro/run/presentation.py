from pathlib import Path
from PIL import Image, ImageDraw
import json
p=Path(__file__).parent
proof=json.loads((p/'run-proof.json').read_text())
dirs=list(proof['directionYaw'])
# Actual 8 exported native PNGs; nearest-neighbor review magnification only.
for scale in [1,4]:
 fs=[]
 for frame in range(8):
  im=Image.new('RGB',(4*36*scale,2*36*scale),(216,210,193))
  for i,d in enumerate(dirs):
   a=Image.open(p/f'{d}-run-{frame}.png').convert('RGBA').resize((32*scale,32*scale),Image.Resampling.NEAREST)
   im.paste(a,((i%4)*36*scale+2*scale,(i//4)*36*scale+2*scale),a)
  fs.append(im)
 f=p/f'run-eight-{scale}x.gif'
 # GIF timing uses centiseconds: alternate 60/70ms to retain exactly 520ms.
 durations=[60,70]*4
 fs[0].save(f,save_all=True,append_images=fs[1:],duration=durations,loop=0,disposal=2,optimize=False)
 check=Image.open(f)
 assert check.n_frames==8
 assert sum((check.seek(i),check.info['duration'])[1]for i in range(8))==proof['durationMs']
