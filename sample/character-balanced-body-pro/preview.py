"""Review presentation only. Run after node replay.mjs. Needs Pillow."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
p=Path(__file__).resolve().parent
board=Image.open(p/'comparison-4x.png').convert('RGB')
canvas=Image.new('RGB',(board.width+180,board.height+100),(244,241,231))
d=ImageDraw.Draw(canvas)
try:
    font=ImageFont.truetype('DejaVuSans.ttf',17)
    small=ImageFont.truetype('DejaVuSans.ttf',14)
except OSError:
    font=small=ImageFont.load_default()
canvas.paste(board,(180,84))
d.text((18,13),"Native balanced body • 16px tile scale",font=font,fill=(60,53,50))
for i,kind in enumerate(['Colour-coded mannequin','Dressed prototype']):
    d.text((180+i*512,42),kind,font=font,fill=(60,53,50))
for r,lab in enumerate(['1×1 compact','1×2 adult','2×2 broad','2×2 lean']):
    d.text((17,84+r*128+55),lab,font=font,fill=(60,53,50))
for i in range(8):
    d.text((180+i*128+27,64),['Front','Back','Right','Left'][i%4],font=small,fill=(60,53,50))
canvas.save(p/'comparison-labelled.png')
for row in ['compact-1x1','adult-1x2','adult-2x2','lean-2x2']:
    for mode in ['mannequin','dressed']:
        frames=[]
        for direction in ['down','right','up','left']:
            im=Image.open(p/f'{row}-{mode}-{direction}.png').convert('RGBA')
            f=Image.new('RGBA',(32,32),(218,214,196,255))
            f.alpha_composite(im,((32-im.width)//2,32-im.height))
            frames.append(f.convert('RGB'))
        for scale in [1,4]:
            ims=[f.resize((32*scale,32*scale),Image.Resampling.NEAREST) for f in frames]
            ims[0].save(p/f'{row}-{mode}-turntable-{scale}x.gif',save_all=True,append_images=ims[1:],duration=650,loop=0,disposal=2)
