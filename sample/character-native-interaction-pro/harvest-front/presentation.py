from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
p=Path(__file__).resolve().parent
proof=json.loads((p/'proof.json').read_text())
def stage(i,scale=4,body=False):
    im=Image.new('RGBA',(32,32),(218,214,196,255))
    im.alpha_composite(Image.open(p/f"{'body' if body else 'frame'}-{i}.png").convert('RGBA'))
    return im.convert('RGB').resize((32*scale,32*scale),Image.Resampling.NEAREST)
for scale in (1,4):
    ims=[stage(i,scale) for i in range(len(proof['records']))]
    # The authored clip is one-shot; avoid presenting a regrown crop loop.
    ims[0].save(p/f'harvest-{scale}x.gif',save_all=True,append_images=ims[1:],duration=[r['duration'] for r in proof['records']],disposal=2)
font=ImageFont.truetype('DejaVuSans.ttf',14)
labels=['Hazır','Əyil','Uzan','Tut','Çıxart','Qaldır','Əldə saxla']
board=Image.new('RGB',(len(labels)*128,284),(239,236,223));dr=ImageDraw.Draw(board)
for i,r in enumerate(proof['records']):
    x=i*128
    dr.text((x+5,5),labels[i],font=font,fill=(52,48,44))
    board.paste(stage(i),(x,24))
    overlay=stage(i,body=True)
    d=ImageDraw.Draw(overlay)
    pts={k:((v['x']+.5)*4,(v['y']+.5)*4) for k,v in r['solved'].items()}
    pairs=[('root','hips'),('hips','torso'),('torso','head')]+[(side+'-'+u,side+'-'+v) for side in ('near','far') for u,v in [('thigh','shin'),('shin','foot'),('upper-arm','forearm'),('forearm','hand')]]+[(a,b) for a,b in [('hips','near-thigh'),('hips','far-thigh'),('torso','near-upper-arm'),('torso','far-upper-arm')]]
    for a,b in pairs:d.line([pts[a],pts[b]],fill=(244,220,99),width=2)
    for k,(u,v) in pts.items():d.ellipse((u-2,v-2,u+2,v+2),fill=(91,208,225) if k.startswith('near') else (238,143,121) if k.startswith('far') else (255,234,167),outline=(60,40,40))
    if r.get('event')=='harvest_grasp':
        u,v=pts['near-hand'];d.ellipse((u-4,v-4,u+4,v+4),outline=(255,116,59),width=2)
    board.paste(overlay,(x,156))
board.save(p/'harvest-labelled-rig-4x.png')
