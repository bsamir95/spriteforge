"""Pillow verifies original native tree GIF/frame/layer proof independently."""
from pathlib import Path
from PIL import Image
from collections import deque
import json,hashlib,sys
out=Path(sys.argv[1] if len(sys.argv)>1 else 'output/style-world-trees-f')
p=json.loads((out/'proof.json').read_text())
profile=json.loads(Path('sample/pro-style-world-f/style-profile.json').read_text())['style']
palette={x.lower() for x in profile['palette']}
roles={k:set(map(str.lower,v)) for k,v in profile['materials'].items()}
roles['bark']|={'#d2a36a'}
roles['wood']|={'#302b2b','#f1cba0'}
roles['autumn']={'#794441','#9c543b','#cf874a','#e2b765','#ac6550'}
def rgb(t):return '#'+bytes(t[:3]).hex()
def sha(im):return hashlib.sha256(im.tobytes()).hexdigest()
def alpha(im):return {(x,y) for y in range(im.height) for x in range(im.width) if im.getpixel((x,y))[3]}
def groups(points):
    left=set(points);out=[]
    while left:
        start=left.pop();q=deque([start]);c={start}
        while q:
            x,y=q.popleft()
            for dx in (-1,0,1):
                for dy in (-1,0,1):
                    z=x+dx,y+dy
                    if z in left:left.remove(z);c.add(z);q.append(z)
        out.append(c)
    return out
def strip_frames(path,w,h,n):
    im=Image.open(path).convert('RGBA')
    assert im.size==(w*n,h)
    return [im.crop((i*w,0,(i+1)*w,h)) for i in range(n)]
records={};total_layers=0;root_hashes={};foliageCounts={};pineNeedleHashes={};snowOverhangChecks=[]
for a in p['assets']:
    key=a['key']+'-'+a['state'];w,h=a['width'],a['height'];n=len(a['frameHashes'])
    frames=strip_frames(out/(key+'-frames-native.png'),w,h,n)
    assert all(sha(f)==v for f,v in zip(frames,a['frameHashes']))
    layers={}
    for j,(name,report) in enumerate(a['layerReports'].items()):
        track=strip_frames(out/(key+'-layer-'+str(j)+'.png'),w,h,n)
        assert all(sha(im)==v for im,v in zip(track,report['frameHashes']))
        assert all(px[3]==0 or px[3]==255 and rgb(px) in roles[report['role']] for im in track for px in im.get_flattened_data())
        total_layers+=n;layers[name]=track
        if not report['moving']:assert len(set(map(sha,track)))==1
    root=next(name for name in layers if name.startswith('Root and trunk'))
    root_hashes.setdefault(a['key'],set()).add(sha(layers[root][0]))
    lower=[f.crop((0,a['anchor'][1]-5,w,h)).tobytes() for f in frames]
    assert len(set(lower))==1
    moving=set()
    for name,r in a['layerReports'].items():
        if r['moving'] and r['visible']:
            for f in layers[name]:moving|=alpha(f)
    for i,f in enumerate(frames):
        assert all(px[3]==0 or px[3]==255 and rgb(px) in palette for px in f.get_flattened_data())
        assert all(0<x<w-1 and 0<y<h-1 for x,y in alpha(f))
        structure=set()
        for name,r in a['layerReports'].items():
            if r['visible'] and not name.startswith(('Cast shadow','Ground litter','Falling leaves')):structure|=alpha(layers[name][i])
        assert len(groups(structure))==1
        for x in range(w):
            for y in range(h):
                if f.getpixel((x,y))!=frames[0].getpixel((x,y)):assert (x,y) in moving
    actual_transition=[sum(a!=b for a,b in zip(frames[i].get_flattened_data(),frames[(i+1)%n].get_flattened_data())) for i in range(n)]
    assert actual_transition==a['transitionPixels']
    if n>1:
        gif=Image.open(out/(key+'.gif'));d=0
        for i in range(gif.n_frames):gif.seek(i);d+=gif.info['duration']
        assert d==sum(a['durationMs'])
        assert actual_transition[-1]<=max(actual_transition[:-1])
    d={'frames':n,'distinct':len(set(map(sha,frames))),'layerFrames':n*len(layers),'connectedPerFrame':True,'groundAndBaseRGBAExact':True,'motionMaskConfined':True,'loopSeamNativePixelChanges':actual_transition[-1]}
    if a['key']=='elm':
        foliageCounts[key]=[len(set().union(*(alpha(layers[name][i]) for name in layers if ('crown' in name or 'Wind leaf tips' in name) and a['layerReports'][name]['visible']))) for i in range(n)]
    if a['key']=='pine':
        pineNeedleHashes[key]=[a['layerReports'][name]['frameHashes'] for name in ('Needle tiers · leaves','Wind needle tips · leaves')]
    if key=='pine-snowy':
        for snow,needle in zip(layers['Wind snow tips · snow'],layers['Wind needle tips · leaves']):
            points=alpha(needle);cover=alpha(snow)
            gap=sum(not any((x+dx,y+dy) in points for dx in (-1,0,1) for dy in (-1,0,1)) for x,y in cover)
            assert gap==0,'Moving snow should rest on corresponding needle fringe'
            snowOverhangChecks.append(len(cover))
    if key=='elm-late-autumn':
        track=layers['Falling leaves · autumn'];assert not alpha(track[0]) and not alpha(track[-1])
        # Three lane-specific leaf trajectories genuinely move down when visible;
        # their independent channel contains no trunk, foliage or ground pixels.
        trajectories=[]
        for left,right in [(0,32),(32,52),(52,w)]:
            ys=[]
            for f in track:
                c={q for q in alpha(f) if left<=q[0]<right}
                if c:ys.append(round(sum(y for x,y in c)/len(c),3))
            assert len(ys)>=3 and all(b>a for a,b in zip(ys,ys[1:])),ys
            trajectories.append(ys)
        d['fallingLeafYCentroids']=trajectories;d['fallingLayerSeparateEmptyAtSeam']=True
        # Native strip of just the falling leaf cels, no composited trunk.
        im=Image.open(out/(key+'-layer-'+str(list(layers).index('Falling leaves · autumn'))+'.png')).convert('RGBA')
        im.save(out/'falling-leaves-only-native.png',optimize=True)
    records[key]=d
assert all(len(s)==1 for s in root_hashes.values())
assert profile['locked'] and len(palette)==42
assert max(foliageCounts['elm-late-autumn'])<min(foliageCounts['elm-summer'])
assert not any(foliageCounts['elm-winter-bare']) and not any(foliageCounts['elm-broken'])
assert pineNeedleHashes['pine-summer']==pineNeedleHashes['pine-snowy']
result={'sharedNativeRootHashes':{k:list(v)[0] for k,v in root_hashes.items()},'assetStateFrameCount':sum(r['frames'] for r in records.values()),'candidateLayerFrameCount':total_layers,'paletteCount':len(palette),'elmFoliageOpaquePerFrame':foliageCounts,'pineNeedleRGBAAcrossSeasonsExact':True,'movingSnowNeedleContactChecks':snowOverhangChecks,'assets':records,'scope':'Independent exact native geometry/alpha/palette/role/loop motion proof, no aesthetic rating.'}
(out/'python-qa.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result))
