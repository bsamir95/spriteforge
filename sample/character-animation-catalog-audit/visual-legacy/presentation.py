from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'catalog-proof.json').read_text())
font=ImageFont.truetype('DejaVuSans.ttf',12)
bg=(218,214,196,255)
dlabels=['ön','sağ','arxa','sol']
chars=['fermer','cəngavər','ork']
def sheet(tag,scale,indices):
    im=Image.open(p/f'{tag}-native.png').convert('RGBA');n=q['catalog'][tag]['count'];s=32*scale
    dst=Image.new('RGB',(100+n*s,32+len(indices)*s),bg[:3]);d=ImageDraw.Draw(dst)
    d.text((4,3),tag,font=font,fill=(56,50,44))
    for j in range(n):d.text((100+j*s+3,17),str(j+1),font=font,fill=(56,50,44))
    for pos,i in enumerate(indices):
        d.text((4,32+pos*s+max(0,s//2-6)),chars[i//4]+' '+dlabels[i%4],font=font,fill=(56,50,44))
        fr=im.crop((0,i*32,n*32,(i+1)*32)).resize((n*s,s),Image.Resampling.NEAREST)
        dst.paste(fr,(100,32+pos*s),fr)
    return dst
for t in q['tags']:
    for s in (1,3):sheet(t,s,list(range(12))).save(p/f'{t}-{s}x-labelled.png')
groups=[
 ['idle','walk','run','jump','sprint','dodge'],
 ['attack','heavy-attack','block','hurt','ko','death'],
 ['water','equip-axe','chop','equip-can','till','plant'],
 ['harvest','mine','scythe','dig','fish-cast','fish-wait','fish-reel'],
 ['pick-up','carry-idle','carry-walk','put-down','push','pull'],
 ['sit','open','wave','laugh','cry','talk']
]
for gi,gg in enumerate(groups):
    sheets=[sheet(t,2,[0,1,4,5,8,9]) for t in gg]
    # Two columns, all native phases. Near side+front every character.
    w=max(x.width for x in sheets);h=max(x.height for x in sheets)
    b=Image.new('RGB',(2*w,((len(sheets)+1)//2)*h),bg[:3])
    for i,im in enumerate(sheets):b.paste(im,((i%2)*w,(i//2)*h))
    b.save(p/f'review-group-{gi+1}-2x.png')
print('37 native 1x/3x full direction sheets; six review groups')
