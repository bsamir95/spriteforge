from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'catalog-proof.json').read_text());r=json.loads((p/'owner-proof.json').read_text())
font=ImageFont.truetype('DejaVuSans.ttf',13)
cases=[('ko','orc','down',4,'Y31: qol'),('ko','orc','up',4,'Y31: qol'),('death','farmer','right',2,'Y31: palto'),('death','farmer','left',2,'Y31: palto'),('fish-cast','orc','down',6,'Ayrı görünən sap'),('fish-reel','farmer','right',2,'Ayrı görünən sap'),('mine','orc','down',5,'Diaqonal təmas'),('equip-axe','orc','right',2,'Diaqonal təmas')]
board=Image.new('RGB',(4*216,2*260+32),(239,236,223));dr=ImageDraw.Draw(board);dr.text((8,6),'Actual legacy kadrlar: sərhəd və görünən komponent diaqnostikası (6×)',font=font,fill=(56,50,44))
for i,(tag,c,d,pos,label) in enumerate(cases):
 info=next(x for x in q['catalog'][tag]['records']if x['character']==c and x['direction']==d);idx=q['catalog'][tag]['records'].index(info);im=Image.open(p/f'{tag}-native.png').convert('RGBA').crop(((pos-1)*32,idx*32,pos*32,idx*32+32));im=im.resize((192,192),Image.Resampling.NEAREST)
 x=12+(i%4)*216;y=36+(i//4)*260
 dr.text((x,y),f'{c}/{tag}/{d}',font=font,fill=(56,50,44));dr.text((x,y+17),f'Kadr {pos} · {label}',font=font,fill=(56,50,44));bg=Image.new('RGBA',(192,192),(218,214,196,255));bg.alpha_composite(im);board.paste(bg.convert('RGB'),(x,y+37))
 match=next(z for z in r if (z['tag'],z['character'],z['direction'],z['position'])==(tag,c,d,pos))
 marks=match['edge'] or [px for a in (match['fragment8'] or match['fragment4'])for px in a]
 for k in marks:
  xx=x+k['x']*6;yy=y+37+k['y']*6
  dr.rectangle((xx,yy,xx+5,yy+5),outline=(228,60,54),width=1)
board.save(p/'priority-defects-6x.png')
