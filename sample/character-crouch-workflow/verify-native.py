"""Independent native PNG/GIF diagnostics. Not a score of artistic merit."""
from pathlib import Path
import json, hashlib, sys
from PIL import Image
from collections import deque
root = Path(sys.argv[1]) if len(sys.argv)>1 else Path('sample/character-crouch-workflow/proof')
proof = json.loads((root/'proof.json').read_text())
report=[]
for i,f in enumerate(proof['frames']):
    path=root/f'crouch-{i}.png'; image=Image.open(path).convert('RGBA')
    assert hashlib.sha256(path.read_bytes()).hexdigest()==f['hash']
    assert image.size==(32,32)
    alpha=image.getchannel('A')
    assert set(alpha.getdata())=={0,255}
    occupied={(x,y) for y in range(32) for x in range(32) if alpha.getpixel((x,y))}
    assert all(0<x<31 and 0<y<31 for x,y in occupied)
    # Require a connected silhouette; four-neighbor pixel art outlines do not
    # silently pass where a detached limb touches only diagonally.
    pending=set(occupied);sizes=[]
    while pending:
        seed=pending.pop(); q=deque([seed]); n=1
        while q:
            x,y=q.popleft()
            for pt in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
                if pt in pending: pending.remove(pt);q.append(pt);n+=1
        sizes.append(n)
    assert len(sizes)==1, (i,sizes)
    report.append({'frame':i,'opaquePixels':len(occupied),'components4':len(sizes),'bounds':image.getbbox()})
gif=Image.open(root/'crouch-1x.gif')
assert gif.n_frames==7 and gif.size==(32,32)
assert 'loop' not in gif.info, 'non-looping authored clip must not auto-repeat'
durations=[]
for i,f in enumerate(proof['frames']):
    gif.seek(i);duration=gif.info['duration'];durations.append(duration)
    assert abs(duration-f['duration'])<=5
against={'nativeFrames':report,'gifFrameMs':durations,'nonLoopGIF':True,'scope':'technical PNG silhouette and GIF timing inspection; no art score'}
(root/'python-proof.json').write_text(json.dumps(against,indent=2)+'\n')
print('PASS independent Python 7 connected native silhouettes, 7 non-loop GIF frame durations')
