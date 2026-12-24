"""Whole-native-pixel preview presentation; assets remain actual engine exports."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
p=Path(__file__).resolve().parent
directions=['down','down-right','right','up-right','up','up-left','left','down-left']
labels=['Ön','Ön-sağ','Sağ','Arxa-sağ','Arxa','Arxa-sol','Sol','Ön-sol']
font=ImageFont.truetype('DejaVuSans.ttf',15)
bg=(218,214,196,255)
def canvas(f):
    im=Image.new('RGBA',(32,32),bg)
    im.alpha_composite(Image.open(p/f).convert('RGBA'))
    return im.convert('RGB')
for d in directions:
    ims=[canvas(f'{d}-walk-{i}.png') for i in range(8)]
    for scale in (1,4):
        frames=[im.resize((32*scale,32*scale),Image.Resampling.NEAREST) for im in ims]
        frames[0].save(p/f'{d}-walk-{scale}x.gif',save_all=True,append_images=frames[1:],duration=100,loop=0,disposal=2)
ims=[canvas(f'{d}-idle-0.png') for d in directions]
for scale in (1,4):
    frames=[im.resize((32*scale,32*scale),Image.Resampling.NEAREST) for im in ims]
    frames[0].save(p/f'orc-turntable-{scale}x.gif',save_all=True,append_images=frames[1:],duration=550,loop=0,disposal=2)
board=Image.open(p/'comparison-4x.png').convert('RGB')
stage=Image.new('RGB',(board.width+120,board.height+28),(239,236,223))
draw=ImageDraw.Draw(stage)
stage.paste(board,(120,28))
draw.text((8,70),'İnsan',font=font,fill=(49,45,45));draw.text((8,198),'Ork',font=font,fill=(49,45,45))
for i,label in enumerate(labels):draw.text((120+i*128+6,5),label,font=font,fill=(49,45,45))
stage.save(p/'comparison-labelled.png')
