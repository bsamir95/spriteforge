"""Independent Pillow geometry, native frame and actual gameplay GIF checks."""
import sys, json, hashlib, zipfile, io
from pathlib import Path
from PIL import Image
from collections import deque
p=Path(sys.argv[1] if len(sys.argv)>1 else 'output/native-grass-wind')
meta=json.loads((p/'proof.json').read_text())
results=[]
for index,r in enumerate(meta['frames']):
    gif=Image.open(p/f'grass-{index}.gif')
    frames=[]
    duration=[]
    # GIF can combine two identical held cels. Native sheet has all 8 authored poses.
    for n in range(gif.n_frames):
        gif.seek(n);frames.append(gif.convert('RGBA'));duration.append(gif.info['duration'])
    assert sum(duration)==sum(r['durationMs'])
    w,h=r['dimensions'];stable=h-r['stableRows']
    sheet=Image.open(p/'grass-poses-native.png').convert('RGBA')
    source=[sheet.crop((j*20,index*20,j*20+w,index*20+h)) for j in range(8)]
    assert all(hashlib.sha256(im.tobytes()).hexdigest()==r['frameHashes'][j] for j,im in enumerate(source))
    grounded=0
    for im in source:
        pix=im.load();left={(x,y) for y in range(h) for x in range(w) if pix[x,y][3]}
        while left:
            start=left.pop();todo=deque([start]);reaches_base=start[1]>=stable
            while todo:
                x,y=todo.popleft()
                for dx in (-1,0,1):
                    for dy in (-1,0,1):
                        nxt=(x+dx,y+dy)
                        if nxt in left:
                            left.remove(nxt);todo.append(nxt);reaches_base|=nxt[1]>=stable
            assert reaches_base,'Floating detached blade component'
            grounded+=1
        assert im.crop((0,stable,w,h)).tobytes()==source[0].crop((0,stable,w,h)).tobytes()
    results.append({'name':r['name'],'authoredFrames':len(source),'gifEncodedFrames':len(frames),'gifDurationMs':sum(duration),'grounded8ConnectedComponents':grounded,'fixedBaseRGBA':True})
# All grounded rows stay off the visible path; flexible tips may overhang naturally.
with zipfile.ZipFile(p/'godot.zip') as z:
    manifest=json.loads(z.read('scene.json'))
    path=Image.open(io.BytesIO(z.read('path-overlay.png'))).convert('RGBA')
    tip_overhang=0; grounded_path_overlap=0; checked=0
    for prop in manifest['props']:
        if 'animation' not in prop:continue
        for frame in prop['animation']['frames']:
            im=Image.open(io.BytesIO(z.read(frame['image']))).convert('RGBA')
            for y in range(im.height):
                for x in range(im.width):
                    if not im.getpixel((x,y))[3]:continue
                    wx=prop['x']-prop['anchor'][0]+x;wy=prop['y']-prop['anchor'][1]+y
                    checked+=1
                    if path.getpixel((wx,wy))[3]:
                        if y>=im.height-4:grounded_path_overlap+=1
                        else:tip_overhang+=1
    assert grounded_path_overlap==0
actual=sorted(p.glob('native-frame-*.png'))
if actual:
    images=[Image.open(a).convert('RGB') for a in actual]
    assert all(im.size==(320,256) for im in images)
    images[0].save(p/'actual-gameplay-native.gif',save_all=True,append_images=images[1:],duration=100,loop=0,optimize=False)
    # Round-trip all native playback screen capture colors (not just GIF timings).
    gif=Image.open(p/'actual-gameplay-native.gif')
    assert sum(gif.info.get('duration',0) for n in range(gif.n_frames) if not gif.seek(n))==len(images)*100
    # Exact captured frame comparison permits duplicate consecutive cels encoded as holds.
    n=0
    for j in range(gif.n_frames):
        gif.seek(j)
        for _ in range(gif.info['duration']//100):
            assert gif.convert('RGB').tobytes()==images[n].tobytes(),'GIF altered captured colors'
            n+=1
    assert n==len(images)
meta={'assets':results,'pathOpaqueOccurrenceChecks':checked,'groundedPathOverlap':grounded_path_overlap,'tipOverhangOccurrences':tip_overhang,'runtimeNativeCaptureCount':len(actual),'previewGifPixelsExact':bool(actual),'scope':'8-connected grounded silhouette and fixed RGBA base; sampled screenshot GIF, no physical wind or biomechanical/art score'}
(p/'python-qa.json').write_text(json.dumps(meta,indent=2)+'\n');print(json.dumps(meta))
