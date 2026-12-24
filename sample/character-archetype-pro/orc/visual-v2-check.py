"""Validate native render geometry against human and V1 checkpoint, render visual A/B."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import json, subprocess, io
p=Path(__file__).resolve().parent
repo=p.parents[2]
s=p.parent.parent/'character-stylized-walk-pro'/'art'
q=json.loads((p/'proof.json').read_text())
stats=[]; v1=[]
def old_file(n):
    rel=(p/n).relative_to(repo)
    return subprocess.check_output(['git','show',f'8971ef4:{rel.as_posix()}'],cwd=repo)
for d,record in q['records'].items():
    for f in record['frames']:
        i=f['frame']; name=f"{d}-{'idle' if i==0 else 'walk'}-{max(0,i-1)}.png"
        new=Image.open(p/name).convert('RGBA')
        old=Image.open(s/(f'{d}.png' if i==0 else f'{d}-walk-{i-1}.png')).convert('RGBA')
        v=Image.open(io.BytesIO(old_file(name))).convert('RGBA')
        a=new.getchannel('A'); b=old.getchannel('A'); c=v.getchannel('A')
        ap=list(a.get_flattened_data()); bp=list(b.get_flattened_data()); cp=list(c.get_flattened_data())
        changed=sum(x!=y for x,y in zip(ap,bp))
        stats.append({'direction':d,'frame':i,'alphaChangedPixels':changed,'newOpaque':sum(x>0 for x in ap),'oldOpaque':sum(x>0 for x in bp),'newBounds':a.getbbox(),'oldBounds':b.getbbox()})
        n=a.getbbox(); prior=c.getbbox()
        assert n[0]>=prior[0] and n[1]>=prior[1] and n[2]<=prior[2] and n[3]<=prior[3], (d,i,n,prior)
        v1.append({'direction':d,'frame':i,'v1Bounds':prior,'v2Bounds':n,'alphaDifference':sum(x!=y for x,y in zip(ap,cp)),'rgbaDifference':sum(x!=y for x,y in zip(new.get_flattened_data(),v.get_flattened_data()))})
assert all(s['alphaChangedPixels']>0 for s in stats)
touch=[s for s in stats if s['newBounds'][3]==32]
assert all(s['oldBounds'][3]==32 for s in touch)
(p/'shape-qa.json').write_text(json.dumps({'newSilhouetteFrames':len(stats),'noRecolorOnly':True,'minAlphaDifference':min(s['alphaChangedPixels'] for s in stats),'maxAlphaDifference':max(s['alphaChangedPixels'] for s in stats),'bottomBoundaryTouchFrames':touch,'records':stats},indent=2))
(p/'v2-shape-qa.json').write_text(json.dumps({'v1Commit':'8971ef4','boundedRefinementFrames':len(v1),'noNewBounds':True,'minPixelDifference':min(s['rgbaDifference'] for s in v1),'maxPixelDifference':max(s['rgbaDifference'] for s in v1),'records':v1},indent=2))
dirs=['down','down-right','right','up-right','up','up-left','left','down-left']
labels=['Ön','Ön-sağ','Sağ','Arxa-sağ','Arxa','Arxa-sol','Sol','Ön-sol']
font=ImageFont.truetype('DejaVuSans.ttf',15)
board=Image.new('RGB',(1144,284),(239,236,223))
draw=ImageDraw.Draw(board)
draw.text((8,70),'Ork V1',font=font,fill=(49,45,45));draw.text((8,198),'Ork V2',font=font,fill=(49,45,45))
for i,(d,label) in enumerate(zip(dirs,labels)):
    draw.text((120+i*128+6,5),label,font=font,fill=(49,45,45))
    name=f'{d}-idle-0.png'
    for row,im in enumerate([Image.open(io.BytesIO(old_file(name))).convert('RGBA'),Image.open(p/name).convert('RGBA')]):
        f=Image.new('RGBA',(32,32),(218,214,196,255));f.alpha_composite(im)
        board.paste(f.convert('RGB').resize((128,128),Image.Resampling.NEAREST),(120+i*128,28+row*128))
board.save(p/'v1-v2-labelled.png')
print('V2 bounded native changes',len(v1),'frames; no new edge contact, human distinct mask',len(stats),'frames')
