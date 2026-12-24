from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
p=Path(__file__).resolve().parent;q=json.loads((p/'proof.json').read_text());bg=(218,214,196,255)
def stage(i,scale=4,body=False):
    im=Image.new('RGBA',(32,32),bg);im.alpha_composite(Image.open(p/f'{"body" if body else "frame"}-{i}.png').convert('RGBA'));return im.convert('RGB').resize((32*scale,32*scale),Image.Resampling.NEAREST)
for tag in ('fish-wait','fish-reel'):
    subset=[(i,r) for i,r in enumerate(q['records']) if r['tag']==tag]
    for scale in (1,4):
        imgs=[stage(i,scale) for i,r in subset];imgs[0].save(p/f'{tag}-{scale}x.gif',save_all=True,append_images=imgs[1:],duration=[r['duration'] for i,r in subset],loop=0,disposal=2)
board=Image.new('RGB',(1280,170),(239,236,223));d=ImageDraw.Draw(board);font=ImageFont.truetype('DejaVuSans.ttf',14)
labels=['Gözlə','Üzgəc qalxır','Sakitləş','Üzgəc sürüşür','Hazır','Makaraya çat','İlk çəkim','Sarğı','Qaytar','Hazır']
for i,r in enumerate(q['records']):
    x=i*128;d.text((x+5,5),labels[i],font=font,fill=(52,48,44));board.paste(stage(i),(x,24))
board.save(p/'fish-labelled-4x.png')
