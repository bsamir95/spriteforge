"""Read-only independent Python check of native SpriteForge outputs (not art drawing)."""
import argparse, json, hashlib, io, zipfile
from pathlib import Path
from PIL import Image, ImageOps
p=argparse.ArgumentParser()
p.add_argument('folder',nargs='?',default='sample/blank-asset-benchmark/gazelle')
a=p.parse_args()
root=Path(a.folder)
report=json.loads((root/'summary.json').read_text())
dirs=report['directionOrder']; palette={bytes.fromhex(v[1:]) for v in report['palette']}
sha=lambda d:hashlib.sha256(d).hexdigest()
data={}
contact_checks={}
for d in dirs:
    rgba=[];framebounds=[];opaque_max=0;hoof=0;hoof_total=0;support_counts=[]
    for f in range(10):
        im=Image.open(root/f'{d}-{f}.png').convert('RGBA')
        assert im.size==(48,48)
        px=list(im.getdata());raw=im.tobytes()
        assert all(v[3] in (0,255) for v in px),'partial alpha'
        assert all(bytes(v[:3]) in palette for v in px if v[3]),'palette escape'
        rgba.append(raw);framebounds.append(im.getbbox())
        assert sha(raw)==report['frameStats'][d][f]['rgba']
        g=report['gait'][d][f]
        for key,leg in g['legs'].items():
            x,y=leg['foot'];v=im.getpixel((x,y))
            hoof+=int(v[:3] == (52,42,50) and v[3]==255);hoof_total+=1
            near=key.startswith('near')
            expected=(40 if near else (36 if d in ('left','right') else 36))
            # Check authored contact trajectory, not simulated world lock.
            if leg['contact']:assert y==expected,(d,f,key,y,expected)
            else:assert y<expected,(d,f,key,y,expected)
        if f>=2:support_counts.append(g['contactCount'])
    assert len({sha(v) for v in rgba[2:]})==8
    assert support_counts==[3,3,3,3,3,3,3,3],support_counts
    data[d]=rgba;contact_checks[d]={'plannedGroundedSupportCounts':support_counts,'compositeDarkHoofPixelsAtDeclaredCenter':hoof,'declaredCenters':hoof_total,'allGroundedFootYMatchNativeProjectedBaseline':True,'alphaBounds':framebounds}
assert len({sha(v[0]) for v in data.values()})==4
right=Image.frombytes('RGBA',(48,48),data['right'][0])
assert ImageOps.mirror(right).tobytes()!=data['left'][0]

# Actual linked-direction bundle: every PNG atlas cell equals source RGBA.
with zipfile.ZipFile(root/'gazelle-directional.zip') as z:
    m=json.loads(z.read('animations.json'))
    sheet=Image.open(io.BytesIO(z.read('sheet.png'))).convert('RGBA')
    assert m['directions']==dirs and len(m['frames'])==40 and m['cell']==[48,48]
    for f in m['frames']:
        x,y,w,h=f['rect'];ix=f['index']%10;d=f['direction']
        assert sheet.crop((x,y,x+w,y+h)).tobytes()==data[d][ix]
        assert f['duration']==(550 if ix==0 else 190 if ix==1 else 110)
        assert f['loop'] and f['anchor']==[.5,40/48]
gif_checks={}
for d in dirs:
    for tag,n,ms in [('idle',2,[550,190]),('walk',8,[110]*8)]:
        with Image.open(root/f'{d}-{tag}.gif') as gif:
            durations=[]
            for f in range(gif.n_frames):gif.seek(f);durations.append(gif.info.get('duration'))
            assert gif.n_frames==n and gif.size==(192,192) and gif.info.get('loop')==0 and durations==ms,(d,tag,durations)
            gif_checks[f'{d}-{tag}']={'frames':n,'durationMs':durations,'loop':True}
output={'actualNativeFrames':40,'perDirectionUniqueWalkFrames':8,'alphaAndPaletteExact':True,'activeDirectionHashesDistinct':True,'leftRightNotExactRastersMirror':True,'sheetCellsExact':40,'gifClips':gif_checks,'contactChecks':contact_checks,'scope':'Authored in-place motion and projected contact heights, no calibrated world-speed or IK art claim. Overlapping far/near hooves can occlude each other; dark center count is diagnostic, not unconditional support proof.'}
(root/'python-audit.json').write_text(json.dumps(output,indent=2)+'\n')
print(json.dumps({'nativeFrames':40,'exactSheetCells':40,'gifClips':len(gif_checks),'hoofPixelCenters':{k:[v['compositeDarkHoofPixelsAtDeclaredCenter'],v['declaredCenters']]for k,v in contact_checks.items()}}))
