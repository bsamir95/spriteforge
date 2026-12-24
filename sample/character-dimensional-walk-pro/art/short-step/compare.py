"""Old 5px step vs new 4px step, exact actual renders; no artwork edits."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
p=Path(__file__).resolve().parent
old=p.parent
proof=json.loads((p/'walk-art-proof.json').read_text())
dirs=proof['cardinal']; bg=(218,214,196)
boards=[Image.open(old/'walk-native-1x.png').convert('RGB'),Image.open(p/'walk-native-1x.png').convert('RGB')]
w,h=boards[0].size
assert boards[1].size==(w,h)
board=Image.new('RGB',(w,h*2),bg)
board.paste(boards[0],(0,0));board.paste(boards[1],(0,h))
board.save(p/'step-compare-1x.png');board.resize((w*4,h*8),Image.Resampling.NEAREST).save(p/'step-compare-4x.png')
out=Image.new('RGB',(w*4,h*8+70),(239,236,223))
dr=ImageDraw.Draw(out);font=ImageFont.truetype('DejaVuSans.ttf',16)
dr.text((8,8),'Əvvəlki: 5 px addım (12.5 px/s, şaquli 6.25)',font=font,fill=(56,50,44))
out.paste(boards[0].resize((w*4,h*4),Image.Resampling.NEAREST),(0,32))
dr.text((8,h*4+40),'Yeni: 4 px addım (10 px/s, şaquli 5)',font=font,fill=(56,50,44))
out.paste(boards[1].resize((w*4,h*4),Image.Resampling.NEAREST),(0,h*4+66))
out.save(p/'step-compare-labelled-4x.png')
for scale in (1,4):
    frames=[]
    for i in range(8):
        fr=Image.new('RGB',(128*scale,64*scale),bg)
        for r,base in enumerate([old,p]):
            for j,d in enumerate(dirs):
                stage=Image.new('RGBA',(32,32),bg+(255,));stage.alpha_composite(Image.open(base/f'{d}-walk-{i}.png').convert('RGBA'))
                fr.paste(stage.convert('RGB').resize((32*scale,32*scale),Image.Resampling.NEAREST),(j*32*scale,r*32*scale))
        frames.append(fr)
    name=p/f'step-compare-{scale}x.gif'
    frames[0].save(name,save_all=True,append_images=frames[1:],duration=proof['frameMs'],loop=0,disposal=2)
    with Image.open(name) as g:
        assert g.n_frames==8
        for i,fr in enumerate(frames):
            g.seek(i);assert g.convert('RGB').tobytes()==fr.tobytes();assert g.info['duration']==proof['frameMs']
print('Actual 5px vs 4px step comparison: 1x/4x exact stills and decoded 8-frame 100ms GIFs')
