"""Render actual native frames to nearest-neighbor presentation only."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'walk-art-proof.json').read_text())
font=ImageFont.truetype('DejaVuSans.ttf',13)
labels={'down':'Ön','down-right':'Ön-sağ','right':'Sağ','up-right':'Arxa-sağ','up':'Arxa','up-left':'Arxa-sol','left':'Sol','down-left':'Ön-sol'}
bg=(218,214,196,255)
phases=['Təmas A','Keçid A','Təmas B','Keçid B']
def native(d,i):
    stage=Image.new('RGBA',(16,16),bg);stage.alpha_composite(Image.open(p/f'{d}-walk-{i}.png').convert('RGBA'));return stage.convert('RGB')
def gif_exact(frames,name):
    frames[0].save(name,save_all=True,append_images=frames[1:],duration=q['frameMs'],loop=0,disposal=2)
    with Image.open(name) as g:
        assert g.n_frames==4,(name,g.n_frames)
        for i,fr in enumerate(frames):
            g.seek(i);assert g.convert('RGB').tobytes()==fr.tobytes();assert g.info['duration']==q['frameMs']
board=Image.new('RGB',(368,570),(239,236,223));dr=ImageDraw.Draw(board)
dr.text((4,5),'1×1 — native 16×16, 4 faza, 140ms',font=font,fill=(56,50,44))
for i,label in enumerate(phases):dr.text((84+i*70,28),label,font=font,fill=(56,50,44))
animations={}
for j,d in enumerate(q['dirs']):
    frames=[native(d,i)for i in range(4)];animations[d]=frames
    dr.text((4,58+j*64),labels[d],font=font,fill=(56,50,44))
    for i,fr in enumerate(frames):board.paste(fr.resize((64,64),Image.Resampling.NEAREST),(84+i*70,48+j*64))
    for scale in (1,4):
        gif_exact([fr.resize((16*scale,16*scale),Image.Resampling.NEAREST) for fr in frames],p/f'{d}-walk-{scale}x.gif')
board.save(p/'walk-labelled-4x.png')
allframes=[]
for i in range(4):
    fr=Image.new('RGB',(256,128),bg[:3])
    for j,d in enumerate(q['dirs']):fr.paste(animations[d][i].resize((64,64),Image.Resampling.NEAREST),((j%4)*64,(j//4)*64))
    allframes.append(fr)
gif_exact(allframes,p/'walk-eight-views-4x.gif')
print('Actual GIF frames: 4×140ms; all exact')
