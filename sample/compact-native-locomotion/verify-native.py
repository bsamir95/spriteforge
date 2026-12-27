"""Independent native frame/GIF diagnostics; technical quality only."""
from pathlib import Path
import json, hashlib, sys
from PIL import Image
import numpy as np
import cv2
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('sample/compact-native-locomotion/proof')
proof=json.loads((root/'proof.json').read_text())
report=[]
for d in ['down','left','right','up']:
    for kind in ['walk','run']:
        frames=proof['facts'][d][kind]
        gif=Image.open(root/f'{d}-{kind}-1x.gif')
        assert gif.size==(32,32) and gif.n_frames==len(frames)
        actual_ms=[]
        for i,f in enumerate(frames):
            path=root/f'{d}-{kind}-{i}.png'
            assert hashlib.sha256(path.read_bytes()).hexdigest()==f['hash']
            image=Image.open(path).convert('RGBA')
            alpha=np.array(image)[:,:,3]
            assert set(np.unique(alpha))=={0,255}
            n,_=cv2.connectedComponents((alpha>0).astype(np.uint8),connectivity=4)
            assert n==2,(d,kind,i,n)
            x,y,r,b=image.getbbox()
            assert 0<x<r<32 and 0<y<b<32
            gif.seek(i);ms=gif.info['duration']
            assert abs(ms-f['ms'])<=5
            actual_ms.append(ms)
            if kind=='run' and i%3==2:
                assert not f['contacts'] and all(s['sole'][1]<29 for s in f['soles'].values())
        report.append({'direction':d,'kind':kind,'nativePNGCount':len(frames),'gifDurationsMs':actual_ms,'components4':1,'binaryAlpha':True})
(root/'python-proof.json').write_text(json.dumps({'nativeFrames':sum(r['nativePNGCount'] for r in report),'reports':report,'scope':'actual PNG hash/alpha/connected silhouette, native GIF centisecond duration and explicit flight phases; not bədii bal'},indent=2)+'\n')
# Side-by-side art comparison at unscaled native pixels (top previous
# original 26px master, bottom current compact 28px; no resampling).
old=Image.open(Path(__file__).resolve().parent.parent/'human-natural-anatomy-pro'/'proof'/'walk-1x.png').convert('RGBA')
new=Image.open(root/'walk-1x.png').convert('RGBA')
assert old.size==new.size
comparison=Image.new('RGBA',(old.width,old.height+new.height),(224,218,197,255))
comparison.alpha_composite(old,(0,0));comparison.alpha_composite(new,(0,old.height))
comparison.save(root/'old-new-walk-1x.png')
comparison.resize((comparison.width*4,comparison.height*4),Image.Resampling.NEAREST).save(root/'old-new-walk-4x.png')
print('PASS 56 native motion frames and 8 actual exported GIFs')
