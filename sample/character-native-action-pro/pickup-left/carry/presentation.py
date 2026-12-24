from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'proof.json').read_text())
bg=(218,214,196,255)
def stage(name,scale):
    im=Image.new('RGBA',(32,32),bg);im.alpha_composite(Image.open(p/name).convert('RGBA'));return im.convert('RGB').resize((32*scale,32*scale),Image.Resampling.NEAREST)
for tag in ('carry-idle','carry-walk'):
    rows=[r for r in q['records'] if r['tag']==tag]
    for scale in (1,4):
        frames=[stage(f'{tag}-{r["index"]}.png',scale) for r in rows]
        frames[0].save(p/f'{tag}-{scale}x.gif',save_all=True,append_images=frames[1:],duration=[r['duration'] for r in rows],loop=0,disposal=2)
# This is a neutral review strip at native scale; render actual 2D solved
# joints over each frame for inspection, not game-asset pixels.
board=Image.new('RGB',(1024,560),(239,236,223));d=ImageDraw.Draw(board)
font=ImageFont.truetype('DejaVuSans.ttf',14)
for r in q['records']:
    x=r['index']*128;y=0 if r['tag']=='carry-idle' else 280
    d.text((x+7,y+5),('Beldə saxlama' if r['tag']=='carry-idle' else r['phase'])+' '+str(r['index']+1),font=font,fill=(52,48,44))
    f=stage(f'{r["tag"]}-{r["index"]}.png',4);board.paste(f,(x,y+24))
    j={k:((v['x']+.5)*4,(v['y']+.5)*4) for k,v in r['solved'].items()}
    dr=ImageDraw.Draw(f)
    pairs=[('root','hips'),('hips','torso'),('torso','head')]+[(side+'-'+u,side+'-'+v) for side in ('near','far') for u,v in [('thigh','shin'),('shin','foot'),('upper-arm','forearm'),('forearm','hand')]]+[(a,b) for a,b in [('hips','near-thigh'),('hips','far-thigh'),('torso','near-upper-arm'),('torso','far-upper-arm')]]
    for a,b in pairs:dr.line([j[a],j[b]],fill=(244,220,99),width=2)
    for k,(cx,cy) in j.items():dr.ellipse((cx-2,cy-2,cx+2,cy+2),fill=(91,208,225) if k.startswith('near') else (238,143,121) if k.startswith('far') else (255,234,167),outline=(60,40,40))
    board.paste(f,(x,y+152))
board.save(p/'carry-labelled-rig-4x.png')
