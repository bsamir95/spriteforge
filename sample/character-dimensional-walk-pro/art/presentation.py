"""Presentation from exact actual native PNGs; no art generation."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'walk-art-proof.json').read_text())
bg=(218,214,196,255)
font=ImageFont.truetype('DejaVuSans.ttf',13)
title=ImageFont.truetype('DejaVuSans.ttf',16)
labels={'down':'Ön','up':'Arxa','right':'Sağ','left':'Sol'}
phase=['Təmas A','Eniş A','Keçid A','Qalxış A','Təmas B','Eniş B','Keçid B','Qalxış B']
board=Image.new('RGB',(1024,580),(239,236,223));dr=ImageDraw.Draw(board)
dr.text((8,5),'Canonical physical Walk — 4 istiqamət, 8 kadr (100 ms)',font=title,fill=(56,50,44))
for i,label in enumerate(phase):dr.text((i*128+8,30),label,font=font,fill=(56,50,44))
animations={}
for j,d in enumerate(q['cardinal']):
    frames=[]
    for i in range(8):
        im=Image.open(p/f'{d}-walk-{i}.png').convert('RGBA');stage=Image.new('RGBA',(32,32),bg);stage.alpha_composite(im);fr=stage.convert('RGB');frames.append(fr)
        board.paste(fr.resize((128,128),Image.Resampling.NEAREST),(i*128,50+j*132))
    dr.text((5,51+j*132),labels[d],font=font,fill=(56,50,44))
    animations[d]=frames
    for scale in (1,4):
        ims=[f.resize((32*scale,32*scale),Image.Resampling.NEAREST) for f in frames]
        name=p/f'{d}-walk-{scale}x.gif'
        ims[0].save(name,save_all=True,append_images=ims[1:],duration=q['frameMs'],loop=0,disposal=2)
        with Image.open(name) as g:
            assert g.n_frames==8
            for i,expected in enumerate(ims):
                g.seek(i);assert g.convert('RGB').tobytes()==expected.tobytes();assert g.info['duration']==q['frameMs']
board.save(p/'walk-labelled-4x.png')
stack=[]
for i in range(8):
    frame=Image.new('RGB',(512,128),bg[:3])
    for j,d in enumerate(q['cardinal']):frame.paste(animations[d][i].resize((128,128),Image.Resampling.NEAREST),(j*128,0))
    stack.append(frame)
stack[0].save(p/'walk-four-views-4x.gif',save_all=True,append_images=stack[1:],duration=q['frameMs'],loop=0,disposal=2)
with Image.open(p/'walk-four-views-4x.gif')as g:
    assert g.n_frames==8
    for i,expected in enumerate(stack):
        g.seek(i);assert g.convert('RGB').tobytes()==expected.tobytes();assert g.info['duration']==q['frameMs']
print('Actual 8-frame GIFs decoded pixel-exact at both scales and exact 100ms.')
