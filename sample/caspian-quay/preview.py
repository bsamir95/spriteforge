"""Build a 2x nearest-neighbor contact sheet from real SpriteForge scene exports."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import sys
root=Path(sys.argv[1] if len(sys.argv)>1 else 'output/caspian-pixels')
out=Image.new('RGB',(1744,1040),'#171c26')
d=ImageDraw.Draw(out)
font=lambda n,b=False:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if b else '')+'.ttf',n)
d.text((34,21),'CASPIAN QUAY',font=font(42,True),fill='#f0d8ad')
d.text((36,79),'SPRITEFORGE    /    ORIGINAL 2D GAME ASSET PILOT',font=font(17,True),fill='#84b7b2')
for i,(m,label) in enumerate([('day','01   DAYLIGHT'),('dusk','02   DUSK')]):
 x=30+852*i
 im=Image.open(root/m/'quay.png').convert('RGB')
 image=im.resize((im.width*2,im.height*2),Image.Resampling.NEAREST)
 out.paste(image,(x,130));d.text((x,718),label,font=font(18,True),fill='#e7d0a9')
d.line((34,756,1710,756),fill='#354252',width=2)
d.text((35,771),'MODULAR FACADES',font=font(18,True),fill='#84b7b2')
d.text((941,771),'LIMESTONE FLOOR / 7 MATCHING EDGES',font=font(18,True),fill='#84b7b2')
for i,(key,title) in enumerate([('customs-house','Customs House'),('rope-warehouse','Rope Warehouse'),('dye-shop','Dye Shop')]):
 x=36+297*i; y=803
 d.rounded_rectangle((x,y,x+277,y+212),radius=12,fill='#242c39')
 with Image.open(root/'day'/f'{key}.png') as raw:
  art=raw.convert('RGBA')
  ratio=2
  art=art.resize((art.width*ratio,art.height*ratio),Image.Resampling.NEAREST)
  out.paste(art,(x+(277-art.width)//2,y+4+(176-art.height)//2),art)
 d.text((x+12,y+184),title,font=font(17,True),fill='#e7d0a9')
for i in range(7):
 x=942+i*110;y=827
 with Image.open(root/'day'/('sand.png' if i==0 else f'sand-{i}.png')) as raw:
  tile=raw.convert('RGB').resize((96,96),Image.Resampling.NEAREST)
  out.paste(tile,(x,y))
 d.text((x+2,y+108),f'{i+1:02}',font=font(16),fill='#e7d0a9')
out.save(root/'caspian-quay-preview.png',optimize=True)
