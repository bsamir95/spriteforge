"""Independent offline analysis of actual native saved images; no model fit or runtime dependency."""
import hashlib, json, sys
from pathlib import Path
from PIL import Image
base = Path(sys.argv[1]); proof=json.loads((base/'proof.json').read_text())
records=[]; count=0
for direction in proof['directions']:
    frames=proof['references'][direction]['frames']; unique=set(); sizes=[]
    for f in frames:
        filename=f'{direction}-idle.png' if f['index']==0 else f'{direction}-walk-{f["index"]-1}.png'
        raw=(base/filename).read_bytes(); assert hashlib.sha256(raw).hexdigest()==f['hash']
        im=Image.open(base/filename).convert('RGBA'); assert im.size==(32,32)
        assert set(im.getchannel('A').tobytes())<={0,255}
        pixels={(x,y) for y in range(32) for x in range(32) if im.getpixel((x,y))[3]}
        assert pixels and all(0<x<31 and 0<y<31 for x,y in pixels)
        opaque=len(pixels); pending=set(pixels); comps=[]
        while pending:
            stack=[pending.pop()]; n=0
            while stack:
                x,y=stack.pop(); n+=1
                for p in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:
                    if p in pending: pending.remove(p); stack.append(p)
            comps.append(n)
        assert comps==[opaque], (direction, f['index'],comps)
        unique.add(im.tobytes());sizes.append(opaque); count+=1
    assert len(unique)==9
    records.append({'direction':direction,'distinctFrames':len(unique),'opaqueMin':min(sizes),'opaqueMax':max(sizes)})
assert count==36
for d in proof['drift']:
    assert d['visibleSupportFrames']==3 and not d['visibleSoleOcclusionCaution']
    assert d['visibleWorldSoleDrift']<=.05
result={'scope':'independent original PNG byte hash, binary alpha, native bounds, contiguous four-neighbor silhouette, unique per view; contact record numerical check only','frames':count,'records':records,'supportIntervals':len(proof['drift']),'maxRecordedVisibleSupportDrift':max(d['visibleWorldSoleDrift'] for d in proof['drift'])}
(base/'python-native-proof.json').write_text(json.dumps(result,indent=2)+'\n'); print(json.dumps(result,indent=2))
