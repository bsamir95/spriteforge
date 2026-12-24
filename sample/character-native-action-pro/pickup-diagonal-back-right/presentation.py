from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
p=Path(__file__).resolve().parent
proof=json.loads((p/'proof.json').read_text())
B=(218,214,196,255)
def stage(i,scale=4,body=False):
    f=Image.new('RGBA',(32,32),B);f.alpha_composite(Image.open(p/f"{'body' if body else 'frame'}-{i}.png").convert('RGBA'));return f.convert('RGB').resize((32*scale,32*scale),Image.Resampling.NEAREST)
for tag in ('floor-pickup','floor-putdown'):
    pairs=[(i,r) for i,r in enumerate(proof['records']) if r['tag']==tag]
    for scale in (1,4):
        imgs=[stage(i,scale) for i,_ in pairs]
        imgs[0].save(p/f'{tag}-{scale}x.gif',save_all=True,append_images=imgs[1:],duration=[r['duration'] for _,r in pairs],loop=0,disposal=2)
font=ImageFont.truetype('DejaVuSans.ttf',14)
labels=['Hazır','Dizləri bük','Əyil','Tut','Yerdən qaldır','Qalx','Beldə tut','Beldə tut','Endir','Yerə qoy','Burax','Qalx']
for row,indices in [('pickup',range(7)),('putdown',range(7,12))]:
    width=len(indices)*128;board=Image.new('RGB',(width,284),(239,236,223));dr=ImageDraw.Draw(board)
    for col,i in enumerate(indices):
        r=proof['records'][i];dr.text((col*128+7,5),labels[i],font=font,fill=(52,48,44))
        board.paste(stage(i),(col*128,24));overlay=stage(i,body=True);d=ImageDraw.Draw(overlay)
        j=r['solved']
        pairs=[('root','hips'),('hips','torso'),('torso','head')]+[(side+'-'+u,side+'-'+v) for side in ('near','far') for u,v in [('thigh','shin'),('shin','foot'),('upper-arm','forearm'),('forearm','hand')]]+[(a,b) for a,b in [('hips','near-thigh'),('hips','far-thigh'),('torso','near-upper-arm'),('torso','far-upper-arm')]]
        pts={k:((v['x']+.5)*4,(v['y']+.5)*4) for k,v in j.items()}
        for a,b in pairs:d.line([pts[a],pts[b]],fill=(244,220,99),width=2)
        for k,(x,y) in pts.items():d.ellipse((x-2,y-2,x+2,y+2),fill=(91,208,225) if k.startswith('near') else (238,143,121) if k.startswith('far') else (255,234,167),outline=(60,40,40))
        board.paste(overlay,(col*128,156))
    board.save(p/f'{row}-labelled-rig-4x.png')

# Actual engine-rendered per-layer evidence. The bottom row is an explicit
# isolated crate diagnostic, not claimed to be a gameplay composite.
for row,indices in [('pickup',range(7)),('putdown',range(7,12))]:
    width=len(indices)*128; board=Image.new('RGB',(width,286),(239,236,223));d=ImageDraw.Draw(board)
    d.text((5,4),'Real arxa-sağ diaqonal',font=font,fill=(52,48,44))
    d.text((5,146),'İzolə edilmiş yeşik layı (diaqnostika)',font=font,fill=(52,48,44))
    for col,i in enumerate(indices):
        board.paste(stage(i),(col*128,20))
        f=Image.new('RGBA',(32,32),B);f.alpha_composite(Image.open(p/f'crate-{i}.png').convert('RGBA'))
        board.paste(f.convert('RGB').resize((128,128),Image.Resampling.NEAREST),(col*128,160))
    board.save(p/f'{row}-occlusion-diagnostic-4x.png')
