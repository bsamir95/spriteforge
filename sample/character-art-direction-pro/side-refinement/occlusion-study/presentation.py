"""Exact native source presentation, labels and solved rig overlay only."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'proof.json').read_text())
font=ImageFont.truetype('DejaVuSans.ttf',14)
dirs=q['order']; bg=(218,214,196,255)
frames=[]; overlays=[]
for di in dirs:
    f=Image.open(p/f'{di}.png').convert('RGBA')
    stage=Image.new('RGBA',(32,32),bg);stage.alpha_composite(f)
    frames.append(stage.convert('RGB'))
    im=stage.resize((128,128),Image.Resampling.NEAREST)
    dr=ImageDraw.Draw(im)
    joints={j['boneId']:((j['x']+.5)*4,(j['y']+.5)*4) for j in q['records'][di]['joints']}
    for bone in q['records'][di]['bones']:
        if bone.get('parentId'):
            dr.line([joints[bone['parentId']],joints[bone['id']]],fill=(249,213,93,255),width=2)
    for label,(x,y) in joints.items():
        col=(59,199,211,255) if label.startswith('near') else (229,121,103,255) if label.startswith('far') else (255,223,104,255)
        dr.ellipse((x-2,y-2,x+2,y+2),fill=col,outline=(55,46,48,255))
    overlays.append(im.convert('RGB'))
for scale in (1,4):
    ims=[f.resize((32*scale,32*scale),Image.Resampling.NEAREST) for f in frames]
    name=p/f'turntable-{scale}x.gif'
    ims[0].save(name,save_all=True,append_images=ims[1:],duration=500,loop=0,disposal=2)
    with Image.open(name) as g:
        assert g.n_frames==len(ims)
        for i,expected in enumerate(ims):
            g.seek(i)
            assert g.convert('RGB').tobytes()==expected.tobytes()
overlays[0].save(p/'turntable-rig-4x.gif',save_all=True,append_images=overlays[1:],duration=500,loop=0,disposal=2)
board=Image.new('RGB',(1024,286),(239,236,223))
draw=ImageDraw.Draw(board)
labels=['Ön','Ön-sağ','Sağ','Arxa-sağ','Arxa','Arxa-sol','Sol','Ön-sol']
for i,(label,fr,o) in enumerate(zip(labels,frames,overlays)):
    draw.text((i*128+9,5),label,font=font,fill=(56,50,44))
    board.paste(fr.resize((128,128),Image.Resampling.NEAREST),(i*128,25))
    board.paste(o,(i*128,157))
board.save(p/'turntable-rig-labelled.png')
print('8 frames exact decoded native and 4x turntable GIF')
