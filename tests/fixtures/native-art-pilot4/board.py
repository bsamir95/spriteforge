from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,sys
m=json.loads(Path(sys.argv[1]).read_text());scale=int(sys.argv[2]); dest=sys.argv[3]
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
f=ImageFont.truetype(font,15);h=ImageFont.truetype(font,22);s=ImageFont.truetype(font,12)
w=600 if scale==1 else 840;cell=w//3;row=95*scale+44
out=Image.new('RGB',(w,row*len(m['groups'])+88),'#dddac7');d=ImageDraw.Draw(out)
d.text((12,8),'Native '+str(scale)+'× · forma ailələri',font=h,fill='#27262a')
d.text((12,38),'Eyni ölçülü oyun pikseli, nearest-neighbor',font=s,fill='#555')
for i,g in enumerate(m['groups']):
 y=74+row*i;d.text((12,y),g['name'],font=f,fill='#27262a')
 for j,a in enumerate(g['assets']):
  im=Image.open(a['path']).convert('RGBA');im=im.resize((im.width*scale,im.height*scale),Image.Resampling.NEAREST)
  x=cell*j+(cell-im.width)//2
  out.paste(im,(x,y+24),im)
  d.text((cell*j+6,y+24+95*scale),a['label'],font=s,fill='#27262a')
out.save(dest)
