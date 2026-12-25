"""Native image measurements only (Pillow); never draw or reconstruct artwork."""
import hashlib
import itertools
import json
import sys
from pathlib import Path
from PIL import Image

root=Path(sys.argv[1] if len(sys.argv)>1 else "sample/blank-asset-benchmark/botany")
report=json.loads((root/"summary.json").read_text())
palette={x.lower() for x in report["profile"]["palette"]}
def pixels(p):
    img=Image.open(p).convert("RGBA")
    return img.size,list(img.getdata())
def mask_from(img,w):
    return {(i%w,i//w) for i,p in enumerate(img) if p[3]}
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def components(mask):
    pending=set(mask);sizes=[]
    while pending:
        stack=[pending.pop()];count=0
        while stack:
            x,y=stack.pop();count+=1
            for xx,yy in itertools.product(range(x-1,x+2),range(y-1,y+2)):
                if (xx,yy) in pending:
                    pending.remove((xx,yy));stack.append((xx,yy))
        sizes.append(count)
    return sorted(sizes,reverse=True)
def silhouette(t,path):
    masks=[]
    for l in t["layers"][1:]:
        (w,h),data=pixels(path/l["file"])
        assert (w,h)==(t["width"],t["height"])
        masks.append(mask_from(data,w))
    return set.union(*masks)
def measure(t,path):
    f=path/t["nativeFile"]
    (w,h),data=pixels(f)
    assert (w,h)==(t["width"],t["height"])
    assert sha(f)==t["nativeSha256"]
    alpha={p[3] for p in data};rgb={'#%02x%02x%02x'%p[:3] for p in data if p[3]}
    assert alpha=={0,255} and rgb<=palette
    (_,blank)=pixels(path/t["blankFile"])
    assert not any(any(p) for p in blank)
    mask=silhouette(t,path)
    bounds=[min(x for x,y in mask),min(y for x,y in mask),max(x for x,y in mask),max(y for x,y in mask)]
    comps=components(mask)
    body_count=len(mask);largest=comps[0]
    assert largest/body_count>.98, (t["slug"],comps)
    cx,cy=t["anchor"][0]*w,t["anchor"][1]*h
    c=t["collision"]
    contact=sum(c["x"]<=x<c["x"]+c["width"] and c["y"]<=y<c["y"]+c["height"] for x,y in mask)
    assert contact>10
    # Width-height comparison of structural silhouettes, measured at registered
    # coordinate; no resizing and no color influence.
    shape={(x-round(cx),y-round(cy)) for x,y in mask}
    return shape,dict(bodyPixels=body_count,bodyBounds=bounds,bodyHeight=bounds[3]-bounds[1]+1,
       bodyWidth=bounds[2]-bounds[0]+1,alphaColors=sorted(alpha),paletteColors=len(rgb),
       bodyComponentSizes=comps,largestComponentFraction=round(largest/body_count,5),
       collisionContactPixels=contact,bodyFootY=bounds[3],
       silhouetteAboveHalfHeightPixels=sum(y<cy-36 for x,y in mask),
       clippedEdgePixels=sum(x in (0,w-1) or y in (0,h-1) for x,y in mask))
def iou(a,b):return len(a&b)/len(a|b)
targets=report["targets"];rows={};shapes={}
for t in targets:
    shapes[t["slug"]], rows[t["slug"]]=measure(t,root)
    assert rows[t["slug"]]["clippedEdgePixels"]==0
season=['spring','summer','autumn','winter']
trunk_hashes=[sha(root/(s+'-layer-2.png')) for s in season]
assert len(set(trunk_hashes))==1
assert len({tuple(next(t["anchor"] for t in targets if t["slug"]==s)) for s in season})==1
assert len({tuple(next(t["collision"].values() for t in targets if t["slug"]==s)) for s in season})==1
season_pairs={a+'/'+b:round(iou(shapes[a],shapes[b]),5) for a,b in itertools.combinations(season,2)}
distinct_pairs={a+'/'+b:round(iou(shapes[a],shapes[b]),5) for a,b in itertools.combinations(['willow','birch','dead'],2)}
assert all(x<.9 for x in season_pairs.values())
assert all(x<.9 for x in distinct_pairs.values())
before=json.loads((root/'attempt-1'/'summary.json').read_text())
comparisons={}
for t in before["targets"]:
    m,_=measure(t,root/'attempt-1')
    final=next(x for x in targets if x['slug']==t['slug'])
    change=round(1-iou(m,shapes[t['slug']]),5)
    assert (final['attempts']==1)==(t['nativeSha256']==final['nativeSha256'])
    comparisons[t['slug']]={'silhouetteSymmetricDifferenceFraction':change,'beforePngSha256':t['nativeSha256'],'afterPngSha256':final['nativeSha256'],'attempts':final['attempts']}
result={'scope':'objective native morphology, only asset layers except ground shadow for silhouette; no subjective art score',
        'targets':rows,'distinctShapeIoU':distinct_pairs,'seasonShapeIoU':season_pairs,'identicalSeasonTrunkLayerSha256':trunk_hashes[0],
        'sharedSeasonAnchorAndCollision':True,'attemptComparisons':comparisons,
        'canonicalPaletteAndBinaryAlpha':True,'noStructuralBoundaryClipping':True,'artScore':None,'automaticReward':0}
(root/'morphology-qa.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({'distinctShapeIoU':distinct_pairs,'seasonShapeIoU':season_pairs,'components':{k:v['bodyComponentSizes'] for k,v in rows.items()},'sameTrunk':True,'attempts':{k:v['attempts'] for k,v in comparisons.items()}}))
