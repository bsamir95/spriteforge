"""Verify actual native SDK GIF against exact 1×/3× native frames.
Independent presentation encoder additionally proves exact fallback.
"""
from pathlib import Path
from PIL import Image
import json,sys
out=Path(sys.argv[1] if len(sys.argv)>1 else 'output/style-world-trees-f')
proof=json.loads((out/'proof.json').read_text())
colors=[tuple(bytes.fromhex(c[1:])) for c in proof['palette']]
indices={c:i+1 for i,c in enumerate(colors)}
table=[0,0,0]+[v for c in colors for v in c]
table+=[0]*(768-len(table))
def check_gif(path,frames,durations):
    g=Image.open(path);idx=0;diff=0;total=0
    for i in range(g.n_frames):
        g.seek(i);im=g.convert('RGBA');duration=g.info['duration'];d=0;total+=duration
        while d<duration:
            assert idx<len(frames)
            diff+=sum(a[3]!=b[3] or a[3] and a[:3]!=b[:3] for a,b in zip(im.get_flattened_data(),frames[idx].get_flattened_data()))
            d+=durations[idx];idx+=1
        assert d==duration
    assert idx==len(frames) and total==sum(durations)
    return {'encodedFrames':g.n_frames,'nativeOccurrences':idx,'durationMs':total,'visibleRGBADifferences':diff}
results={}
for a in proof['assets']:
    n=len(a['frameHashes'])
    if n==1:continue
    key=a['key']+'-'+a['state'];w,h=a['width'],a['height']
    sheet=Image.open(out/(key+'-frames-native.png')).convert('RGBA')
    frames=[sheet.crop((i*w,0,(i+1)*w,h)) for i in range(n)]
    native=check_gif(out/(key+'.gif'),frames,a['durationMs'])
    zoom=check_gif(out/(key+'-3x.gif'),[f.resize((w*3,h*3),Image.Resampling.NEAREST) for f in frames],a['durationMs'])
    assert native['visibleRGBADifferences']==0 and zoom['visibleRGBADifferences']==0,key
    indexed=[]
    for frame in frames:
        im=Image.new('P',(w,h),0);im.putpalette(table)
        im.putdata([indices[(r,g,b)] if alpha else 0 for r,g,b,alpha in frame.get_flattened_data()])
        indexed.append(im)
    destination=out/(key+'-presentation.gif')
    indexed[0].save(destination,save_all=True,append_images=indexed[1:],duration=a['durationMs'],loop=0,transparency=0,disposal=2,optimize=False)
    exact=check_gif(destination,frames,a['durationMs'])
    assert exact['visibleRGBADifferences']==0,key
    results[key]={'fixedSDKExport1x':native,'fixedSDKExport3x':zoom,'presentationFromExactNativeFrames':exact}
(out/'gif-qa.json').write_text(json.dumps({'results':results,'scope':'Exact fixed native SDK GIF, both 1× and 3×; independent fallback presentation also exact. No changes to native artwork.'},indent=2)+'\n')
print(json.dumps(results))
