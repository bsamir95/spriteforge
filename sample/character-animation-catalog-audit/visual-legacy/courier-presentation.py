from pathlib import Path
from PIL import Image,ImageDraw
import json
p=Path(__file__).resolve().parent/'courier';q=json.loads((p/'catalog-proof.json').read_text())
bg=(218,214,196)
groups=[['idle','walk','run','jump','sprint','dodge'],['attack','heavy-attack','block','hurt','ko','death'],['water','equip-axe','chop','equip-can','till','plant'],['harvest','mine','scythe','dig','fish-cast','fish-wait','fish-reel'],['pick-up','carry-idle','carry-walk','put-down','push','pull'],['sit','open','wave','laugh','cry','talk']]
def sheet(t,s):
 im=Image.open(p/f'{t}-native.png').convert('RGBA');b=Image.new('RGB',(54+im.width*s,24+64*s),bg);dr=ImageDraw.Draw(b);dr.text((4,3),t,fill=(48,44,40));im=im.resize((im.width*s,im.height*s),Image.Resampling.NEAREST);b.paste(im,(54,24),im);dr.text((4,24+16*s),'on',fill=(48,44,40));dr.text((4,24+48*s),'sag',fill=(48,44,40));return b
for t in q['tags']:sheet(t,1).save(p/f'{t}-1x-labelled.png')
for i,ts in enumerate(groups):
 ims=[sheet(t,3)for t in ts];w=max(i.width for i in ims);h=max(i.height for i in ims)
 b=Image.new('RGB',(w*2,((len(ims)+1)//2)*h),bg)
 for n,im in enumerate(ims):b.paste(im,(n%2*w,n//2*h))
 b.save(p/f'review-group-{i+1}-3x.png')
