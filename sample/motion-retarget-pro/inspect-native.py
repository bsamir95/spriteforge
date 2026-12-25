"""Read only real exported native RGBA comparisons; no model or mutation."""
from collections import Counter
from pathlib import Path
from PIL import Image
import json,sys

def count_components(pixels,w,h):
    pending={(x,y) for y in range(h) for x in range(w) if pixels[x,y][3]}
    out=[]
    while pending:
        seed=pending.pop(); stack=[seed]; n=1
        while stack:
            x,y=stack.pop()
            for dx,dy in ((0,-1),(0,1),(-1,0),(1,0),(-1,-1),(-1,1),(1,-1),(1,1)):
                q=x+dx,y+dy
                if q in pending: pending.remove(q); stack.append(q); n+=1
        out.append(n)
    return sorted(out,reverse=True)

def frame_checks(im, x,y,w,h):
    c=im.crop((x,y,x+w,y+h)); p=c.load();data=[p[x,y] for y in range(h) for x in range(w)]
    return {'opaque':sum(a==255 for r,g,b,a in data),
            'partialAlpha':sum(0<a<255 for r,g,b,a in data),
            'components8':count_components(p,w,h)}

root=Path(sys.argv[1] if len(sys.argv)>1 else 'output/retarget-pro')
out={}
for species,wh,count in [('human',32,[8,7,3,4,3]),('gazelle',48,[9])]:
    im=Image.open(root/species/'donor-target-native.png').convert('RGBA')
    pairs=[]
    for row,frames in enumerate(count):
        for i in range(frames):
            donor=frame_checks(im,i*wh,2*row*wh,wh,wh)
            target=frame_checks(im,i*wh,(2*row+1)*wh,wh,wh)
            pairs.append({'row':row,'frame':i,'source':donor,'target':target})
    out[species]={'pairs':pairs,'targetComponentCounts':dict(Counter(len(f['target']['components8']) for f in pairs)),
        'targetPartialAlpha':sum(f['target']['partialAlpha'] for f in pairs),
        'note':'Connectivity includes intentionally separate prop/shadow; diagnostics alone are not art or contact acceptance.'}
(root/'python-native-diagnostic.json').write_text(json.dumps(out,indent=2)+'\n')
for species,report in out.items():print(species,len(report['pairs']),report['targetComponentCounts'],report['targetPartialAlpha'])
