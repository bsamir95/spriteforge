"""Only presentation; source and variant artwork are native export.asset PNGs."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
here=Path(__file__).resolve().parent
proof=json.loads((here/'proof.json').read_text())
board=Image.new("RGBA",(256,192),(218,214,196,255))
dirs=['down','up','right','left']
for ri,r in enumerate(proof['variants']):
    for di,d in enumerate(dirs):
        old=Image.open(here/'../../character-balanced-body-pro'/f"{r['profile']}-dressed-{d}.png").convert('RGBA')
        new=Image.open(here/r['id']/f'{d}.png').convert('RGBA')
        x,y=di*32+(32-old.width)//2,ri*32+32-old.height
        board.alpha_composite(old,(x,y))
        board.alpha_composite(new,(128+x,y))
board.save(here/'source-vs-variants-1x.png')
img=board.resize((1024,768),Image.Resampling.NEAREST)
img.save(here/'source-vs-variants-4x.png')
out=Image.new("RGB",(img.width+160,img.height+77),(37,42,41))
out.paste(img,(160,77))
d=ImageDraw.Draw(out)
try:
    font=ImageFont.truetype('DejaVuSans.ttf',15)
except OSError:
    font=ImageFont.load_default(size=15)
d.text((160,10),"V6 — ilkin bədən nümunələri",fill="white",font=font)
d.text((672,10),"Yeni görünüşlər — eyni anatomiya",fill="white",font=font)
for c in range(8): d.text((160+c*128+35,45),["ÖN","ARXA","SAĞ","SOL"][c%4],fill=(198,208,192),font=font)
labels=['16×16 Bağban','16×16 Satıcı','16×32 Səyyah','16×32 Bitkiçi','32×32 Dülgər','32×32 Dulusçu']
for r,l in enumerate(labels):d.text((8,77+r*128+60),l,fill="white",font=font)
out.save(here/'comparison-labelled.png')
