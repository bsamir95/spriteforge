"""Verify visible presentation GIF pixels against the actual native output.
GIF uses centisecond timing and can coalesce identical adjacent frames; native
PNG+JSON exported frame count/timing remains authoritative (accept-donor.mjs).
"""
from pathlib import Path
from PIL import Image, ImageChops
import json, sys, hashlib
root=Path(__file__).resolve().parent.parent
report={}
for d,t in [('plant-front','plant'),('harvest-front','harvest'),('fish-right','fish'),('chop-right','chop')]:
    folder=root/d
    q=json.loads((folder/'proof.json').read_text())
    portable=(folder/f'{t}.spriteforge').read_bytes()
    assert hashlib.sha256(portable).hexdigest()==q['projectHash']
    grouped=[]
    for i,r in enumerate(q['records']):
        src=Image.open(folder/f'frame-{i}.png').convert('RGBA')
        assert src.size==(32,32)
        base=Image.new('RGBA',(32,32),(218,214,196,255))
        base.alpha_composite(src)
        if grouped and base.tobytes()==grouped[-1][0].tobytes():
            grouped[-1][1]+=r['duration'];grouped[-1][2]+=1
        else:
            grouped.append([base,r['duration'],1])
    sampled={}
    for scale in (1,4):
        gif=Image.open(folder/f'{t}-{scale}x.gif')
        assert gif.n_frames==len(grouped),(d,scale,'coalesced count')
        expected_total=actual_total=0
        for i,(source,duration,count) in enumerate(grouped):
            gif.seek(i)
            expected=source.resize((32*scale,32*scale),Image.Resampling.NEAREST)
            actual=gif.convert('RGBA')
            assert actual.size==expected.size
            assert actual.tobytes()==expected.tobytes(),(d,scale,i,'presentation pixels')
            actual_ms=gif.info['duration']
            assert abs(actual_ms-duration)<=9*count,(d,scale,i,'GIF centisecond tolerance')
            expected_total+=duration;actual_total+=actual_ms
        sampled[f'{scale}x']={'actualGifFrames':gif.n_frames,'nativeClipFrames':len(q['records']),'visiblePixelsExact':True,'nativeTotalMs':expected_total,'gifTotalMs':actual_total,'centisecondPresentationOnly':True}
    report[d]={'portableHash':q['projectHash'],'sampled':sampled}
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'qa'/'motion-preview-proof.json'
out.write_text(json.dumps(report,indent=2)+'\n')
print(report)
