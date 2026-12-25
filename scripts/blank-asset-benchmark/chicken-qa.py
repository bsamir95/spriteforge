"""Opt-in native contact/loop report; no pixel drawing, model, or anatomy inference."""
import sys,json,hashlib
from pathlib import Path
from PIL import Image
import numpy as np
folder=Path(sys.argv[1])
root=Path(__file__).resolve().parents[2]
profile=json.loads((root/'scripts/blank-asset-benchmark/profile.json').read_text())
proof=json.loads((folder/'proof.json').read_text())
art=np.asarray(Image.open(folder/'all-frames-1x.png').convert('RGBA'))
feet=np.asarray(Image.open(folder/'feet-1x.png').convert('RGBA'))
palette={tuple(bytes.fromhex(c[1:])) for c in profile['palette']}
assert art.shape==feet.shape==(96,216,4)
def different(a,b):
    return int(np.count_nonzero(np.any(a!=b,axis=2)))
def connected(mask):
    pts=set(map(tuple,np.argwhere(mask)))
    sizes=[]
    while pts:
        stack=[pts.pop()];n=0
        while stack:
            y,x=stack.pop();n+=1
            for dy in (-1,0,1):
                for dx in (-1,0,1):
                    if (dy or dx) and (y+dy,x+dx) in pts:
                        pts.remove((y+dy,x+dx));stack.append((y+dy,x+dx))
        sizes.append(n)
    return sorted(sizes,reverse=True)
def foot_coverage(layer):
    # Authored toe pixels actually visible at foot baseline y21, not shadow.
    return int(np.count_nonzero(layer[21,:,3]==255))
reports=[]
directions=proof['directions']
neutral_hashes=[]
for i,dir in enumerate(directions):
    frames=[art[i*24:(i+1)*24,j*24:(j+1)*24] for j in range(9)]
    legs=[feet[i*24:(i+1)*24,j*24:(j+1)*24] for j in range(9)]
    for j,f in enumerate(frames):
        assert hashlib.sha256(f.tobytes()).hexdigest()==proof['rows'][i]['frames'][j]['sha256']
        assert set(np.unique(f[:,:,3]))<={0,255}
        assert set(map(tuple,f[f[:,:,3]>0,:3]))<=palette
    neutral_hashes.append(hashlib.sha256(frames[0].tobytes()).hexdigest())
    contacts=[foot_coverage(f) for f in legs[2:6]]
    assert all(n>0 for n in contacts)
    # Body and legs as visible composite excluding the known separate green shadow.
    components=[]
    for frame in frames:
        mask=(frame[:,:,3]>0)&np.any(frame[:,:,:3]!=np.array([62,101,72]),axis=2)
        components.append(connected(mask))
    assert all(len(c)==1 for c in components), (dir,components)
    walk=[different(frames[j],frames[j+1]) for j in range(2,5)]
    seam=different(frames[5],frames[2])
    assert all(n>0 for n in walk) and seam>0
    assert all(len(set(tuple(map(tuple,l[21])) for l in legs[2:6]))>1 for _ in [0])
    gifs={}
    for name,indices in [('idle',[0,1]),('walk',[2,3,4,5]),('peck',[6,7,8])]:
        actual={}
        for ext in ('gif','apng'):
            with Image.open(folder/(name+'-'+dir+'.'+ext)) as anim:
                assert anim.n_frames==len(indices)
                visible_rgb_errors=[];alpha_errors=[];durations=[]
                for n,j in enumerate(indices):
                    anim.seek(n);rgba=np.asarray(anim.convert('RGBA'))
                    native=np.repeat(np.repeat(frames[j],4,axis=0),4,axis=1)
                    alpha_errors.append(int(np.count_nonzero(rgba[:,:,3]!=native[:,:,3])))
                    visible_rgb_errors.append(int(np.count_nonzero(np.any(rgba[:,:,:3]!=native[:,:,:3],axis=2)&(native[:,:,3]>0))))
                    durations.append(anim.info.get('duration'))
                assert not any(alpha_errors)
                if ext=='apng':
                    assert not any(visible_rgb_errors)
                    assert durations==[proof['rows'][i]['frames'][j]['duration'] for j in indices]
                actual[ext]={'frames':anim.n_frames,'alphaErrors4x':alpha_errors,'visibleRgbErrors4x':visible_rgb_errors,'durationMs':durations}
        gifs[name]=actual
    reports.append({'direction':dir,'walkFrameDeltaPixels':walk,'walkLoopDeltaPixels':seam,'contactsAtY21':contacts,'visibleBodyComponents8Connected':components,'gifs':gifs})
assert len(set(neutral_hashes))==4
report={'scope':'native board and isolated feet, temporal delta evidence (not a biological movement rating)','frames':36,'binaryAlpha':True,'withinLockedPalette':True,'distinctNeutralViews':4,'allWalkFramesHaveAuthoredFootContact':True,'reports':reports,'artisticScore':None}
(folder/'python-qa.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
