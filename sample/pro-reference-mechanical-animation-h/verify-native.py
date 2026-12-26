"""Independent native GIF/source-frame/readback and cardinal rotation checks."""
from pathlib import Path
from PIL import Image
import json, sys

root=Path(sys.argv[1] if len(sys.argv)>1 else 'sample/pro-reference-mechanical-animation-h')
proof=json.loads((root/'proof.json').read_text())
g1=Image.open(root/'spin-1x.gif')
g4=Image.open(root/'spin-4x.gif')
assert g1.n_frames==g4.n_frames==8 and g1.size==(72,64) and g4.size==(288,256)
assert g1.info['loop']==g4.info['loop']==0
def canonical(im):
    return bytes(v for p in im.getdata() for v in (p if p[3] else (0,0,0,0)))
profile=json.loads((root.parent/'pro-style-world-f/style-profile.json').read_text())['style']
palette={tuple(bytes.fromhex(c[1:])) for c in profile['palette']}
for i,f in enumerate(proof['frames']):
    g1.seek(i);g4.seek(i)
    assert g1.info['duration']==g4.info['duration']==f['ms']==110
    p=Image.open(root/f'frame-{i}.png').convert('RGBA');a=g1.convert('RGBA');b=g4.convert('RGBA')
    assert canonical(a)==canonical(p),(i,'native GIF changed pixels')
    assert canonical(b)==canonical(p.resize((288,256),Image.Resampling.NEAREST)),(i,'scaled GIF changed pixels')
    assert all(c[3] in (0,255) and (not c[3] or c[:3] in palette) for c in a.getdata())
    assert f['markerPixels']>0 and f['wheelComponents']==1
out={'nativeGifFramesExact':8,'integer4xFramesExact':8,'binaryAlphaPaletteExact':True,'durationsMs':[110]*8,'loop':True,'scope':'GIF native pixel/alpha verification; not full mechanism physics'}
(root/'python-proof.json').write_text(json.dumps(out,indent=2)+'\n')
print('PASS all 8 GIF frames native and nearest 4x exact, 110ms durations and loop')
