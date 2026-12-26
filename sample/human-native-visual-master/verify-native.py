"""Independent technical native PNG and actual exported GIF diagnostics, no art score."""
from pathlib import Path
import json, hashlib, sys
from PIL import Image
import cv2
import numpy as np
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('sample/human-native-visual-master/proof')
adult=json.loads((root/'proof.json').read_text())
compact=json.loads((root/'compact-proof.json').read_text())
items=[]
for direction in ['down','left','right','up']:
    items.append((direction+'-idle.png',adult['facts'][direction][0]['hash'],(32,48),40))
    items.append(('compact-'+direction+'.png',compact['facts'][direction]['hash'],(32,32),28))
for i,frame in enumerate(adult['facts']['down'][1:]):
    items.append((f'signal-{i}.png',frame['hash'],(32,48),40))
report=[]
for file,sha,size,height in items:
    path=root/file
    assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
    im=Image.open(path).convert('RGBA')
    assert im.size==size
    rgba=np.array(im)
    alpha=rgba[:,:,3]
    assert set(np.unique(alpha))=={0,255}
    components,_=cv2.connectedComponents((alpha>0).astype(np.uint8),connectivity=4)
    assert components==2,(file,components)
    box=im.getbbox()
    assert box[3]-box[1]==height,(file,box,height)
    assert box[0]>0 and box[1]>0 and box[2]<size[0] and box[3]<size[1]
    report.append({'file':file,'size':size,'bounds':box,'opaquePixels':int((alpha>0).sum()),'colors':len(set(map(tuple,rgba[alpha>0,:3]))),'connectedComponents4':1})
gif=Image.open(root/'signal-1x.gif')
assert gif.n_frames==7 and 'loop' not in gif.info
durations=[]
for i,frame in enumerate(adult['facts']['down'][1:]):
    gif.seek(i);ms=gif.info['duration'];durations.append(ms)
    assert abs(ms-frame['ms'])<=5
# Purpose-built visual turntable preview only (not an authored gameplay rotation).
for prefix,base in [('adult',''),('compact','compact-')]:
    files=[root/(base+d+('' if base else '-idle')+'.png') for d in ['down','left','up','right']]
    frames=[Image.open(f).convert('RGBA') for f in files]
    for scale in [1,4]:
        f=[im.resize((im.width*scale,im.height*scale),Image.Resampling.NEAREST) for im in frames]
        # opaque neutral backdrop for legible inspection at game scale
        bg=[]
        for im in f:
            a=Image.new('RGBA',im.size,(224,218,197,255));a.alpha_composite(im);bg.append(a.convert('RGB'))
        bg[0].save(root/f'{prefix}-rotation-preview-{scale}x.gif',save_all=True,append_images=bg[1:],duration=450,loop=0,disposal=2)
(root/'python-proof.json').write_text(json.dumps({'frames':report,'actualSignalGifFrameMs':durations,'scope':'15 native PNGs, alpha/connected/bounds and actual GIF duration; no artistic merit claim'},indent=2)+'\n')
print('PASS Python 15 native connected alpha-exact PNGs; 7-frame actual signal GIF timing')
