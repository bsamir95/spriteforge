"""Build a 2x nearest-neighbor contact sheet from real SpriteForge scene exports."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import sys
root=Path(sys.argv[1] if len(sys.argv)>1 else 'output/caspian-pixels')
out=Image.new('RGB',(1744,750),'#171c26')
d=ImageDraw.Draw(out)
font=lambda n,b=False:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if b else '')+'.ttf',n)
d.text((34,21),'CASPIAN QUAY',font=font(42,True),fill='#f0d8ad')
d.text((36,79),'SPRITEFORGE    /    ORIGINAL 2D GAME ASSET PILOT',font=font(17,True),fill='#84b7b2')
for i,(m,label) in enumerate([('day','01   DAYLIGHT'),('dusk','02   DUSK')]):
 x=30+852*i
 im=Image.open(root/m/'quay.png').convert('RGB')
 image=im.resize((im.width*2,im.height*2),Image.Resampling.NEAREST)
 out.paste(image,(x,130));d.text((x,718),label,font=font(18,True),fill='#e7d0a9')
out.save(root/'caspian-quay-preview.png',optimize=True)
