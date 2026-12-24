"""Native SpriteForge directional export comparison, no sprite resampling except integer nearest."""
import argparse, io, json, zipfile
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
ap=argparse.ArgumentParser()
ap.add_argument('out',type=Path)
ap.add_argument('sets',nargs='+',help='Label=/path/to/directional.zip')
args=ap.parse_args();args.out.mkdir(parents=True,exist_ok=True)
dirs=['down','down-right','right','up-right','up','up-left','left','down-left']
labels=['Ön','Ön-sağ','Sağ','Arxa-sağ','Arxa','Arxa-sol','Sol','Ön-sol']
bg=(218,214,196)
data=[]
for pair in args.sets:
    name,path=pair.split('=',1)
    with zipfile.ZipFile(path) as z:
        sheet=Image.open(io.BytesIO(z.read('sheet.png'))).convert('RGBA')
        meta=json.loads(z.read('animations.json'))
    assert meta['cell']==[32,32]
    views={}
    for d in dirs:
        clips=[c for c in meta['clips'] if c['direction']==d]
        frames={}
        for tag in ['idle','walk']:
            clip=next(c for c in clips if c['tag'].lower()==tag)
            records=[meta['frames'][i] for i in clip['frames']]
            assert records
            images=[]
            for r in records:
                x,y,w,h=r['rect'];assert [w,h]==[32,32]
                im=sheet.crop((x,y,x+w,y+h))
                native=Image.new('RGBA',(32,32),bg+(255,));native.alpha_composite(im)
                images.append(native.convert('RGB'))
            frames[tag]=(images,[r['duration'] for r in records])
        views[d]=frames
    data.append((name,views))
font=ImageFont.truetype('DejaVuSans.ttf',14)
title=ImageFont.truetype('DejaVuSans.ttf',20)
def native_frame(views,d,tag,ms):
    images,times=views[d][tag];t=ms%sum(times)
    for im,dur in zip(images,times):
        if t<dur:return im
        t-=dur
    raise AssertionError()
def raw_board(tag,ms):
    board=Image.new('RGB',(32*len(dirs),32*len(data)),bg)
    for row,(_,views) in enumerate(data):
        for col,d in enumerate(dirs):
            board.paste(native_frame(views,d,tag,ms),(col*32,row*32))
    return board
def labelled(tag,ms,scale):
    raw=raw_board(tag,ms);w,h=raw.size
    # No resampling artwork except nearest-neighbor integer zoom.
    board=Image.new('RGB',(104+w*scale,55+h*scale),(239,236,223))
    draw=ImageDraw.Draw(board)
    draw.text((10,8),'SpriteForge • native 32×32 • '+('Dayanma' if tag=='idle' else 'Yerimə'),font=title,fill=(56,50,44))
    for c,label in enumerate(labels):draw.text((104+c*32*scale+3,33),label,font=font,fill=(56,50,44))
    for r,(name,_) in enumerate(data):draw.text((8,55+r*32*scale+32),name,font=font,fill=(56,50,44))
    board.paste(raw.resize((w*scale,h*scale),Image.Resampling.NEAREST),(104,55))
    return board
raw_board('idle',0).save(args.out/'archetypes-idle-1x.png')
labelled('idle',0,4).save(args.out/'archetypes-idle-4x.png')
labelled('walk',100,4).save(args.out/'archetypes-walk-4x.png')
# All actual images at 100 ms, no synthetic in-betweening.
for _,views in data:
    for d in dirs:assert all(v==100 for v in views[d]['walk'][1]) and len(views[d]['walk'][0])==8
frames=[raw_board('walk',ms).resize((32*len(dirs)*3,32*len(data)*3),Image.Resampling.NEAREST) for ms in range(0,800,100)]
frames[0].save(args.out/'archetypes-walk-3x.gif',save_all=True,append_images=frames[1:],duration=100,loop=0,disposal=2)
with Image.open(args.out/'archetypes-walk-3x.gif') as im:
    assert im.n_frames==8
    for i,frame in enumerate(frames):
        im.seek(i);assert im.convert('RGB').tobytes()==frame.tobytes();assert im.info['duration']==100
print('Native comparison: '+str(len(data))+' archetypes, 8 directions, 8 actual walk frames; GIF pixel-exact')
