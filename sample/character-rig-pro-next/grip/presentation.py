"""Presentation from actual Engine PNGs and solved native joint coordinates."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
p=Path(__file__).resolve().parent
q=json.loads((p/'crate-grip-proof.json').read_text())
bg=(218,214,196,255)
font=ImageFont.truetype('DejaVuSans.ttf',13)
names=['Tutma','Qaldırma','Yuxarı','Saxlama','Endirmə','Aşağı']
pairs=[('root','hips'),('hips','torso'),('torso','head')]+[(a,b)for s in ('far','near')for a,b in [('hips',s+'-thigh'),(s+'-thigh',s+'-shin'),(s+'-shin',s+'-foot'),('torso',s+'-upper-arm'),(s+'-upper-arm',s+'-forearm'),(s+'-forearm',s+'-hand')]]
def native(i):
    b=Image.new('RGBA',(32,32),bg);b.alpha_composite(Image.open(p/f'frame-{i}.png').convert('RGBA'));return b.convert('RGB')
frames=[native(i).resize((128,128),Image.Resampling.NEAREST) for i in range(6)]
board=Image.new('RGB',(6*128,320),(239,236,223));draw=ImageDraw.Draw(board)
draw.text((6,5),'Native 32×32 — 6 timeline kadrı, sabit ayaqlar və iki IK qol zənciri',font=font,fill=(56,50,44))
for i,f in enumerate(frames):
    draw.text((i*128+4,28),names[i],font=font,fill=(56,50,44));board.paste(f,(i*128,48));g=f.copy();d=ImageDraw.Draw(g);j=q['records'][i]['solved']
    def pos(k):return (j[k]['x']*4+2,j[k]['y']*4+2)
    for a,b in pairs:
        col='#dc761f' if 'near-' in b and ('arm' in b or 'hand' in b) else '#45c7df' if 'far-' in b and ('arm' in b or 'hand' in b) else '#e1eb7a'
        d.line([pos(a),pos(b)],fill=col,width=1)
    for k in j:
        x,y=pos(k);d.ellipse((x-2,y-2,x+2,y+2),fill='#fff5d8',outline='#483c4b',width=1)
    if i==0: pass
    board.paste(g,(i*128,176))
draw.text((6,307),'Aşağı: actual skeleton.inspect_pose diaqnostik örtüyü; narıncı fiziki sol, mavi fiziki sağ qol.',font=font,fill=(56,50,44))
board.save(p/'crate-grip-labeled-overlay-4x.png')
# Identical lifted/hold drawings deliberately merge in GIF; maintain total timeline.
durations=[r['duration']for r in q['records']]
fout=[];dout=[]
for f,d in zip(frames,durations):
    if fout and f.tobytes()==fout[-1].tobytes():dout[-1]+=d
    else:fout.append(f);dout.append(d)
out=p/'crate-grip-4x.gif'
fout[0].save(out,save_all=True,append_images=fout[1:],duration=dout,loop=0,disposal=2)
with Image.open(out) as g:
    assert g.n_frames==len(fout)
    for i,f in enumerate(fout):g.seek(i);assert g.convert('RGB').tobytes()==f.tobytes();assert g.info['duration']==dout[i]
print('GIF actual decoded:',len(fout),'distinct consecutive frames, duration',sum(dout))
