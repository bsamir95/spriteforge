"""Presentation only: native rendered pixels, actual solved bone overlays."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'proof.json').read_text())
font=ImageFont.truetype('DejaVuSans.ttf',13)
title=ImageFont.truetype('DejaVuSans.ttf',16)
dirs=q['order']; bg=(218,214,196,255)
frames=[]; overlays=[]
def rig_overlay(stage,joints,bones):
    im=stage.resize((128,128),Image.Resampling.NEAREST)
    dr=ImageDraw.Draw(im)
    xy={k:((v[0]+.5)*4,(v[1]+.5)*4) for k,v in joints.items()}
    for bone in bones:
        if bone.get('parentId'):
            dr.line([xy[bone['parentId']],xy[bone['id']]],fill=(249,213,93,255),width=2)
    for label,(x,y) in xy.items():
        col=(59,199,211,255) if label.startswith('near') else (229,121,103,255) if label.startswith('far') else (255,223,104,255)
        dr.ellipse((x-2,y-2,x+2,y+2),fill=col,outline=(55,46,48,255))
    return im.convert('RGB')
for di in dirs:
    f=Image.open(p/f'{di}.png').convert('RGBA')
    stage=Image.new('RGBA',(32,32),bg);stage.alpha_composite(f)
    frames.append(stage.convert('RGB'))
    overlays.append(rig_overlay(stage,q['records'][di]['solvedJoints'],q['records'][di]['bones']))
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
board=Image.new('RGB',(1024,316),(239,236,223))
draw=ImageDraw.Draw(board)
draw.text((8,5),'Texniki rig-fit maneken — hazır personaj deyil',font=title,fill=(56,50,44))
labels=['Ön','Ön-sağ','Sağ','Arxa-sağ','Arxa','Arxa-sol','Sol','Ön-sol']
for i,(label,fr,o) in enumerate(zip(labels,frames,overlays)):
    draw.text((i*128+9,32),label,font=font,fill=(56,50,44))
    board.paste(fr.resize((128,128),Image.Resampling.NEAREST),(i*128,52))
    board.paste(o,(i*128,184))
board.save(p/'turntable-rig-labelled.png')
e=json.loads((p/'elbow-proof.json').read_text())
elbow=Image.open(p/'elbow-1x.png').convert('RGB')
before=elbow.crop((3,0,35,32)); after=elbow.crop((41,0,73,32))
j0=q['records']['left']['solvedJoints'];j1={**j0,e['nativeAlias']:e['actualHand']};bones=q['records']['left']['bones']
w=Image.new('RGB',(320,318),(239,236,223));dr=ImageDraw.Draw(w);dr.text((8,6),'Sol dirsək 45° — native poza',font=title,fill=(56,50,44))
for i,(label,fr,j) in enumerate([('Neytral',before,j0),('Dirsək əyilmiş',after,j1)]):
    x=16+i*152
    dr.text((x,32),label,font=font,fill=(56,50,44));w.paste(fr.resize((128,128),Image.Resampling.NEAREST),(x,52));w.paste(rig_overlay(fr,j,bones),(x,184))
w.save(p/'elbow-rig-labelled.png')
print('Eight exact decoded native & enlarged GIF frames and actual native rig overlays.')
