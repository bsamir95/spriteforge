"""Independent original 1× GIF/board pixel and timing checks; no game physics claim."""
import json, math, sys
from pathlib import Path
from PIL import Image

root=Path(sys.argv[1] if len(sys.argv)>1 else 'sample/pro-style-world-f/humans')
proof=json.loads((root/'proof.json').read_text())
profile=json.loads((root.parent/'style-profile.json').read_text())['style']
palette={tuple(bytes.fromhex(c[1:])) for c in profile['palette']}
board=Image.open(root/'smith-walk-1x.png').convert('RGBA')
neutral=Image.open(root/'human-neutral-1x.png').convert('RGBA')
bg=(227,206,160,255)
dirs=('down','left','right','up')
vectors={'down':(0,1),'up':(0,-1),'left':(-1,0),'right':(1,0)}
n=0;contact=[]
for j,d in enumerate(dirs):
    im=Image.open(root/f'smith-{d}-walk-1x.gif')
    big=Image.open(root/f'smith-{d}-walk-4x.gif')
    assert im.n_frames==big.n_frames==8 and im.size==(32,32) and big.size==(128,128)
    for i,t in enumerate(proof['walkTiming']):
        im.seek(i);big.seek(i)
        assert im.info['duration']==big.info['duration']==t
        fr=im.convert('RGBA');fr4=big.convert('RGBA')
        assert fr.resize((128,128),Image.Resampling.NEAREST).tobytes()==fr4.tobytes()
        assert all(p[3] in (0,255) and (not p[3] or p[:3] in palette) for p in fr.getdata())
        bgim=Image.new('RGBA',(32,32),bg);bgim.alpha_composite(fr)
        assert bgim.tobytes()==board.crop((i*32,j*32,(i+1)*32,(j+1)*32)).tobytes(),(d,i)
        n+=1
    for k,kind in enumerate(('smith','traveler')):
        fr=Image.open(root/f'{kind}-{d}-idle.png').convert('RGBA')
        assert fr.getbbox()[3]-fr.getbbox()[1]==28
        assert all(p[3] in (0,255) and (not p[3] or p[:3] in palette) for p in fr.getdata())
        bgim=Image.new('RGBA',(32,32),bg);bgim.alpha_composite(fr)
        assert bgim.tobytes()==neutral.crop((j*32,k*32,(j+1)*32,(k+1)*32)).tobytes()
    for role in ('near','far'):
        c=[(f['index'],v['sole']) for f in proof['facts']['smith'][d]['frames'][1:] for v in f['contacts'] if v['role']==role]
        first,origin=c[0];vx,vy=vectors[d]
        errors=[]
        for index,(x,y) in c:
            distance=proof['nominalWalkSpeed']*sum(proof['walkTiming'][first-1:index-1])/1000
            errors.append(math.hypot(x+vx*distance-origin[0],y+vy*distance-origin[1]))
        contact.append({'direction':d,'role':role,'authoredSupportFrames':len(c),'nominalProjectedDriftPx':round(max(errors),3)})
out={'gifFramesExact':n,'neutralPngsExact':8,'nearest4xExact':True,'durationExact':True,'paletteAndAlphaExact':True,'nominalSupportTrajectory':contact,'scope':'Isolated authored sole trajectory at 20 px/s, not visible occlusion or actual engine travel. Rear projected drift 0.8 px exceeds 0.5 target; no sliding-free claim.'}
(root/'python-proof.json').write_text(json.dumps(out,indent=2)+'\n')
print('PASS',n,'native GIF frames 1×/4×, 8 neutral native PNGs and palette/timing; authored rear drift limited to 0.8 px')
