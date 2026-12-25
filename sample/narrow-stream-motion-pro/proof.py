"""Optional screenshot/independent pixel verification; requires Pillow."""
import json, sys, hashlib
from pathlib import Path
from PIL import Image, ImageDraw
p = Path(sys.argv[1] if len(sys.argv) > 1 else 'output/narrow-stream')
m = json.loads((p/'world-world-motion.json').read_text())
a = Image.open(p/'world-world-motion.png').convert('RGBA')
b = Image.open(p/'godot-world.png').convert('RGBA')
mask = Image.open(p/'world-motion-mask.png').convert('RGBA')
assert a.tobytes() == Image.open(p/'godot-world-motion.png').convert('RGBA').tobytes()
assert (p/'world-routing-mask.png').read_bytes() == (p/'godot-routing-mask.png').read_bytes()
frames = [a.crop((f['x'],f['y'],f['x']+f['width'],f['y']+f['height'])) for f in m['frames']]
changes = [set(i for i,(x,y) in enumerate(zip(b.getdata(),f.getdata())) if x!=y) for f in frames]
assert len({f.tobytes() for f in frames}) == 6
allowed = {i for i,v in enumerate(mask.getdata()) if v[0]==255}
assert all(c and c<=allowed for c in changes)
steps=[sum(x!=y for x,y in zip(frames[i].getdata(),frames[(i+1)%6].getdata())) for i in range(6)]
assert all(0<s<=2*m['rippleCount'] for s in steps)
proof={'frameCount':len(frames),'dimensions':list(b.size),'durationMs':m['frameDurationMs'],'rippleCount':m['rippleCount'],'eligiblePixels':len(allowed),'changedPixels':[len(c) for c in changes],'successiveChangedPixelsIncludingLoop':steps,'outOfMaskChanges':0,'godotAtlasExact':True,'routingMaskExact':True,'sha256NativePixels':[hashlib.sha256(f.tobytes()).hexdigest() for f in frames]}
(p/'proof.json').write_text(json.dumps(proof,indent=2)+'\n')
frames[2].save(p/'native-world-1x.png')
# Nearest-neighbor rendering, fixed crop framing bridge and upper and lower stream.
box=(88,118,156,214); crops=[f.crop(box).resize((272,384),Image.Resampling.NEAREST) for f in frames]
preview=Image.new('RGB',(272*3,408*2),(28,35,42));d=ImageDraw.Draw(preview)
for i,f in enumerate(crops):
 x=(i%3)*272;y=(i//3)*408;preview.paste(f,(x,y+20));d.text((x+8,y+4),f'Native crop 4x | frame {i+1}',fill='white')
preview.save(p/'stream-frames-4x.png')
crops[0].save(p/'stream-loop-4x.gif',save_all=True,append_images=crops[1:],duration=120,loop=0,disposal=2)
print(json.dumps(proof,indent=2))
