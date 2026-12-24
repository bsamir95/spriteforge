"""Native Idle frames rendered by SpriteForge; nearest-neighbor presentation."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'native-idle-proof.json').read_text())
font=ImageFont.truetype('DejaVuSans.ttf',13)
labels={'down':'Ön','down-right':'Ön-sağ','right':'Sağ','up-right':'Arxa-sağ','up':'Arxa','up-left':'Arxa-sol','left':'Sol','down-left':'Ön-sol'}
bg=(218,214,196,255)
phases=['Sakit','Sakit saxla','Nəfəs al','Nəfəs saxla','Nəfəs ver']
def native(d,i):
 stage=Image.new('RGBA',(32,32),bg);stage.alpha_composite(Image.open(p/f'{d}-idle-{i}.png').convert('RGBA'));return stage.convert('RGB')
board=Image.new('RGB',(730,1100),(239,236,223));dr=ImageDraw.Draw(board)
dr.text((5,5),'Native 32×32 · 8 istiqamət · 5 kadr · 1570ms dövr',font=font,fill=(56,50,44))
for i,l in enumerate(phases):dr.text((84+i*128,26),l,font=font,fill=(56,50,44))
frames=[]
for j,d in enumerate(q['dirs']):
 dr.text((4,76+j*128),labels[d],font=font,fill=(56,50,44))
 for i in range(5):board.paste(native(d,i).resize((128,128),Image.Resampling.NEAREST),(84+i*128,48+j*128))
board.save(p/'native-idle-labelled-4x.png')
for i in range(5):
 fr=Image.new('RGB',(512,256),bg[:3])
 for j,d in enumerate(q['dirs']):fr.paste(native(d,i).resize((128,128),Image.Resampling.NEAREST),((j%4)*128,(j//4)*128))
 frames.append(fr)
dur=[r['duration'] for r in q['records']['down']['rows']]
out=[];ds=[]
for f,t in zip(frames,dur):
 if out and f.tobytes()==out[-1].tobytes():ds[-1]+=t
 else:out.append(f);ds.append(t)
path=p/'native-idle-8way-4x.gif';out[0].save(path,save_all=True,append_images=out[1:],duration=ds,loop=0,disposal=2)
with Image.open(path) as g:
 assert g.n_frames==len(out)
 for i,f in enumerate(out):g.seek(i);assert g.convert('RGB').tobytes()==f.tobytes();assert g.info['duration']==ds[i]
print('Exact GIF rendered frames:',len(out),'total',sum(ds),'ms')
