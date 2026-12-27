"""Independent native silhouette and common layer integrity measurements."""
import json, hashlib, sys
from pathlib import Path
from collections import deque, Counter
from PIL import Image
p=Path(sys.argv[1] if len(sys.argv)>1 else 'output/native-tree-lifecycle')
proof=json.loads((p/'proof.json').read_text())
states=['summer','autumn','winter','dead','broken']
w,h=proof['dimensions'];palette={tuple(bytes.fromhex(x[1:])) for x in proof['palette']}
LayerNames=['Cast shadow','Contact roots and lower trunk','Rear crown','Left lateral branch','Right lateral branch','Central leaders','Fine terminal twigs','Front crown','Season material and fracture']
leafLayers=[2,7];structuralLayers=[1,3,4,5,6]
def alpha(im):
    return {(x,y) for y in range(im.height) for x in range(im.width) if im.getpixel((x,y))[3]}
def comps(points):
    left=set(points);result=[]
    while left:
        start=left.pop();q=deque([start]);component={start}
        while q:
            x,y=q.popleft()
            for dx in (-1,0,1):
                for dy in (-1,0,1):
                    z=x+dx,y+dy
                    if z in left:left.remove(z);component.add(z);q.append(z)
        result.append(component)
    return sorted(result,key=len,reverse=True)
def differences(a,b):
    return {'oldOnly':len(a-b),'newOnly':len(b-a),'iou':round(len(a&b)/len(a|b),6)}
records={};root=None;all_struct={};all_leaf={}
for state in states:
    im=Image.open(p/(state+'.png')).convert('RGBA')
    assert im.size==(w,h)
    assert im.crop((0,h-2,w,h)).getchannel('A').getbbox() is None, 'Collision padding must be transparent'
    assert all(a==0 or (a==255 and (r,g,b) in palette) for r,g,b,a in im.getdata())
    assert hashlib.sha256(im.tobytes()).hexdigest()==proof['states'][state]['rasterSha256']
    layers=[Image.open(p/f'{state}-layer-{n}.png').convert('RGBA') for n in range(len(LayerNames))]
    hidden=set(proof['states'][state]['hidden'])
    for name,layer in zip(LayerNames,layers):
        assert layer.size==(w,h)
        assert hashlib.sha256(layer.tobytes()).hexdigest()==proof['states'][state]['layerHashes'][name]
    if root is None:root=layers[1].tobytes()
    assert layers[1].tobytes()==root
    wood=set().union(*(alpha(layers[n]) for n in structuralLayers if LayerNames[n] not in hidden))
    foliage=set().union(*(alpha(layers[n]) for n in leafLayers if LayerNames[n] not in hidden))
    season=alpha(layers[8]);ground=alpha(layers[0])
    # Above the ground region, all painted tree material must connect to the rooted wood.
    # Autumn leaf litter intentionally lives at y>=75, not attached to tree crown.
    structure=wood|foliage|{q for q in season if q[1]<75}
    groups=comps(structure)
    detached=[len(c) for c in groups if not c.intersection(alpha(layers[1]))]
    assert not detached, (state,'orphan tree silhouette',detached)
    assert all(0<x<w-1 and 0<y<h-1 for x,y in structure), (state,'native edge clipping')
    assert proof['states'][state]['anchor']==[proof['anchor'][0]/w,proof['anchor'][1]/h]
    assert proof['states'][state]['pixelScale']==1
    assert proof['states'][state]['tileSize']==32
    assert proof['states'][state]['localCollision']=={'x':33,'y':70,'width':10,'height':12}
    assert proof['states'][state]['localCollision']['y']+12<=h
    # Verify declared native root ground-line has actual rooted ink present.
    ax,ay=proof['anchor'];assert any(abs(x-ax)<=4 and abs(y-ay)<=2 for x,y in alpha(layers[1]))
    all_struct[state]=wood;all_leaf[state]=foliage
    records[state]={'nativeOpaquePixels':len(alpha(im)),'structuralWoodPixels':len(wood),'leafPixels':len(foliage),'seasonPixels':len(season),'castShadowPixels':len(ground),'rootedComponents':len(groups),'detached':detached,'topY':min(y for x,y in structure),'fixedAnchor':True,'fixedRootLayerRGBA':True,'transparentCollisionPaddingRows':2,'layerHashesExact':True,'paletteAlphaExact':True}
assert len(all_leaf['summer'])>len(all_leaf['autumn'])>0
assert not any(all_leaf[state] for state in ['winter','dead','broken'])
assert all_struct['summer']==all_struct['autumn']==all_struct['winter']
assert len(all_struct['dead'])<len(all_struct['winter']) and len(all_struct['broken'])<len(all_struct['dead'])
assert records['broken']['topY']>records['winter']['topY']+10
report={'states':records,'foliageSummerAutumn':differences(all_leaf['summer'],all_leaf['autumn']),'winterDeadWood':differences(all_struct['winter'],all_struct['dead']),'winterBrokenWood':differences(all_struct['winter'],all_struct['broken']),'scope':'Native palette, exact layer material, silhouette/anchor and visible geometry changes. Not an aesthetic score or biological simulation.'}
(p/'python-qa.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
