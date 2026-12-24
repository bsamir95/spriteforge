from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'knight-proof.json').read_text())
font=ImageFont.truetype('DejaVuSans.ttf',13)
labels={'down':'Ön','down-right':'Ön-sağ','right':'Sağ','up-right':'Arxa-sağ','up':'Arxa','up-left':'Arxa-sol','left':'Sol','down-left':'Ön-sol'}
bg=(218,214,196,255)
im=Image.open(p/'knight-compare-4x.png').convert('RGB')
board=Image.new('RGB',(1130,452),(239,236,223)); dr=ImageDraw.Draw(board)
dr.text((5,5),'Native 32×32, 8 istiqamət — mənbə / dəmir zireh / çıxarılan helmet və shield',font=font,fill=(56,50,44))
for i,d in enumerate(q['dirs']):dr.text((100+i*128,29),labels[d],font=font,fill=(56,50,44))
for i,label in enumerate(['Mənbə','Cəngavər','Əlavələrsiz']):dr.text((5,80+i*128),label,font=font,fill=(56,50,44))
board.paste(im,(100,55));board.save(p/'knight-labelled-4x.png')
def native(d,f):
    b=Image.new('RGBA',(32,32),bg);b.alpha_composite(Image.open(p/f'{d}-{f}.png').convert('RGBA'));return b.convert('RGB')
frames=[]
for f in range(1,9):
    fr=Image.new('RGB',(512,256),bg[:3])
    for j,d in enumerate(q['dirs']):fr.paste(native(d,f).resize((128,128),Image.Resampling.NEAREST),((j%4)*128,(j//4)*128))
    frames.append(fr)
out=p/'knight-walk-8way-4x.gif';frames[0].save(out,save_all=True,append_images=frames[1:],duration=q['frameMs'],loop=0,disposal=2)
with Image.open(out) as g:
    assert g.n_frames==8
    for i,fr in enumerate(frames):
        g.seek(i);assert g.convert('RGB').tobytes()==fr.tobytes();assert g.info['duration']==q['frameMs']
print('Exact eight 100ms frames in native palette GIF')
