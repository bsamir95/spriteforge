from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'proof.json').read_text())
bg=(218,214,196,255)
def stage(i,scale=4,body=False):
    im=Image.new('RGBA',(32,32),bg)
    im.alpha_composite(Image.open(p/f'{"body" if body else "frame"}-{i}.png').convert('RGBA'))
    return im.convert('RGB').resize((32*scale,32*scale),Image.Resampling.NEAREST)
for scale in (1,4):
    imgs=[stage(i,scale) for i in range(len(q['records']))]
    imgs[0].save(p/f'plant-{scale}x.gif',save_all=True,append_images=imgs[1:],duration=[r['duration'] for r in q['records']],loop=0,disposal=2)
board=Image.new('RGB',(len(q['records'])*128,284),(239,236,223));d=ImageDraw.Draw(board);font=ImageFont.truetype('DejaVuSans.ttf',14)
labels=['Hazır','Toxumu götür','Uzan','Toxumu səp','Torpağa düşür','Dikəl','Hazır']
for i,r in enumerate(q['records']):
    x=i*128;d.text((x+7,5),labels[i],font=font,fill=(52,48,44));board.paste(stage(i),(x,24))
    f=stage(i,body=True);dr=ImageDraw.Draw(f)
    j={k:((v['x']+.5)*4,(v['y']+.5)*4) for k,v in r['solved'].items()}
    pairs=[('root','hips'),('hips','torso'),('torso','head')]+[(side+'-'+u,side+'-'+v) for side in ('near','far') for u,v in [('thigh','shin'),('shin','foot'),('upper-arm','forearm'),('forearm','hand')]]+[(a,b) for a,b in [('hips','near-thigh'),('hips','far-thigh'),('torso','near-upper-arm'),('torso','far-upper-arm')]]
    for a,b in pairs:dr.line([j[a],j[b]],fill=(244,220,99),width=2)
    for k,(cx,cy)in j.items():dr.ellipse((cx-2,cy-2,cx+2,cy+2),fill=(91,208,225) if k.startswith('near') else (238,143,121) if k.startswith('far') else (255,234,167),outline=(60,40,40))
    board.paste(f,(x,156))
board.save(p/'plant-labelled-rig-4x.png')
