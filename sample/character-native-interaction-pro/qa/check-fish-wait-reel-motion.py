"""Verify fish-wait and fish-reel display GIFs against actual rendered native frames."""
from pathlib import Path
from PIL import Image
import json, sys, hashlib
root=Path(__file__).resolve().parent.parent/'fish-wait-reel-right'
q=json.loads((root/'proof.json').read_text())
assert hashlib.sha256((root/'fish-wait-reel.spriteforge').read_bytes()).hexdigest()==q['projectHash']
report={'portableHash':q['projectHash'],'clips':{}}
for tag,expected_loop in [('fish-wait',True),('fish-reel',False)]:
    grouped=[]
    rows=[r for r in q['records'] if r['tag']==tag]
    for r in rows:
        src=Image.open(root/f'frame-{r["frame"]-9}.png').convert('RGBA')
        assert src.size==(32,32)
        base=Image.new('RGBA',(32,32),(218,214,196,255))
        base.alpha_composite(src)
        if grouped and base.tobytes()==grouped[-1][0].tobytes():
            grouped[-1][1]+=r['duration'];grouped[-1][2]+=1
        else:
            grouped.append([base,r['duration'],1])
    checked={}
    for scale in (1,4):
        gif=Image.open(root/f'{tag}-{scale}x.gif')
        assert gif.n_frames==len(grouped)
        presentation_loops=gif.info.get('loop')==0
        expected_total=actual_total=0
        for i,(frame,duration,count) in enumerate(grouped):
            gif.seek(i)
            expected=frame.resize((32*scale,32*scale),Image.Resampling.NEAREST)
            assert gif.convert('RGBA').tobytes()==expected.tobytes(),(tag,scale,i)
            ms=gif.info['duration']
            assert abs(ms-duration)<=9*count
            expected_total+=duration;actual_total+=ms
        checked[f'{scale}x']={'nativeFrames':len(rows),'gifFrames':gif.n_frames,'visiblePixelsExact':True,'nativeLoop':expected_loop,'presentationLoop':presentation_loops,'nativeTotalMs':expected_total,'gifTotalMs':actual_total}
    report['clips'][tag]=checked
out=Path(sys.argv[1]) if len(sys.argv)>1 else root.parent/'qa'/'fish-wait-reel-motion-proof.json'
out.write_text(json.dumps(report,indent=2)+'\n');print(report)
