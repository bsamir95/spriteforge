"""Exact actual native PNG presentation. No artwork edits."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
p=Path(__file__).resolve().parent
old=p.parents[1]/'character-dimensional-walk-pro'/'art'/'short-step'
q=json.loads((p/'walk-art-proof.json').read_text())
font=ImageFont.truetype('DejaVuSans.ttf',13)
title=ImageFont.truetype('DejaVuSans.ttf',17)
labels={'down':'Ön','down-right':'Ön-sağ','right':'Sağ','up-right':'Arxa-sağ','up':'Arxa','up-left':'Arxa-sol','left':'Sol','down-left':'Ön-sol'}
bg=(218,214,196,255)
phases=['Təmas A','Eniş A','Keçid A','Qalxış A','Təmas B','Eniş B','Keçid B','Qalxış B']
def native(base,d,i):
    stage=Image.new('RGBA',(32,32),bg);stage.alpha_composite(Image.open(base/f'{d}-walk-{i}.png').convert('RGBA'));return stage.convert('RGB')
def gif_exact(frames,name):
    frames[0].save(name,save_all=True,append_images=frames[1:],duration=q['frameMs'],loop=0,disposal=2)
    with Image.open(name) as g:
        assert g.n_frames==8
        for i,fr in enumerate(frames):
            g.seek(i);assert g.convert('RGB').tobytes()==fr.tobytes();assert g.info['duration']==q['frameMs']
board=Image.new('RGB',(1120,1090),(239,236,223));dr=ImageDraw.Draw(board)
dr.text((8,8),'Canonical 8 istiqamətli native Walk — 8 kadr, 100 ms, anchor [16,28]',font=title,fill=(56,50,44))
for i,label in enumerate(phases):dr.text((88+i*128,35),label,font=font,fill=(56,50,44))
animations={}
for j,d in enumerate(q['dirs']):
    frames=[native(p,d,i)for i in range(8)];animations[d]=frames
    dr.text((4,62+j*128),labels[d],font=font,fill=(56,50,44))
    for i,fr in enumerate(frames):board.paste(fr.resize((128,128),Image.Resampling.NEAREST),(88+i*128,56+j*128))
    for scale in (1,4):gif_exact([fr.resize((32*scale,32*scale),Image.Resampling.NEAREST) for fr in frames],p/f'{d}-walk-{scale}x.gif')
board.save(p/'walk-labelled-4x.png')
# All eight views simultaneous game-scale rotation-free movement proof.
allframes=[]
for i in range(8):
    fr=Image.new('RGB',(512,256),bg[:3])
    for j,d in enumerate(q['dirs']):fr.paste(animations[d][i].resize((128,128),Image.Resampling.NEAREST),((j%4)*128,(j//4)*128))
    allframes.append(fr)
gif_exact(allframes,p/'walk-eight-views-4x.gif')
# Cardinal old short-step vs new 1× and 4×, same 4px physical cycle.
card=q['cardinal']; w=8*32;h=4*32
c=Image.new('RGB',(w,h*2),bg[:3])
for r,base in enumerate([old,p]):
    for j,d in enumerate(card):
        for i in range(8):c.paste(native(base,d,i),(i*32,(r*4+j)*32))
c.save(p/'walk-style-compare-1x.png');c.resize((w*4,h*8),Image.Resampling.NEAREST).save(p/'walk-style-compare-4x.png')
for scale in (1,4):
    frames=[]
    for i in range(8):
        fr=Image.new('RGB',(128*scale,64*scale),bg[:3])
        for r,base in enumerate([old,p]):
            for j,d in enumerate(card):fr.paste(native(base,d,i).resize((32*scale,32*scale),Image.Resampling.NEAREST),(j*32*scale,r*32*scale))
        frames.append(fr)
    gif_exact(frames,p/f'walk-style-compare-{scale}x.gif')
print('All actual native GIFs (8 dirs, both 1x/4x) and comparison decode exact 8×100ms')
