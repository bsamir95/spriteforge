"""Independent actual native PNG metric. No SpriteForge implementation imported.
Compare only complete interior material tiles whose 8 neighbors in map are same.
Distances operate on real interior RGB pixels (excl 1px guard border); IDs ignored.
"""
import json,sys,hashlib,itertools,statistics
from pathlib import Path
from PIL import Image

def metrics(im,grid):
    h=len(grid);w=len(grid[0]);assert im.size==(w*32,h*32)
    pix=im.convert('RGBA')
    by_type={}
    for material in '01':
        patches={}
        for y in range(1,h-1):
            for x in range(1,w-1):
                if any(grid[yy][xx]!=material for yy in range(y-1,y+2) for xx in range(x-1,x+2)):
                    continue
                # ignore the guaranteed common edge guard. Compare real RGB byte tuples.
                p=pix.crop((x*32+1,y*32+1,x*32+31,y*32+31))
                patches[x,y]=p.tobytes()
        if not patches:continue
        patterns={hashlib.sha256(b).hexdigest():b for b in patches.values()}
        keys={xy:hashlib.sha256(b).hexdigest() for xy,b in patches.items()}
        weights={k:list(keys.values()).count(k) for k in patterns}
        def changed(a,b):
            return sum(a[i:i+4]!=b[i:i+4] for i in range(0,len(a),4))/(len(a)/4)
        ds={(a,b):changed(patterns[a],patterns[b]) for a,b in itertools.product(patterns,patterns)}
        def pair_metrics(offsets):
            vals=[]
            for (x,y),a in keys.items():
                for dx,dy in offsets:
                    b=keys.get((x+dx,y+dy))
                    if b is not None: vals.append(ds[a,b])
            if not vals:return None
            return {'pairs':len(vals),'exactPct':round(100*sum(v==0 for v in vals)/len(vals),2),
              'near3Pct':round(100*sum(v<=.03 for v in vals)/len(vals),2),
              'meanChangedPct':round(100*statistics.mean(vals),2)}
        distinct=[ds[a,b] for a,b in itertools.combinations(patterns,2)]
        by_type[material]={'interiorCells':len(patches),'uniquePatterns':len(patterns),'countsDescending':sorted(weights.values(),reverse=True),
          'distinctPatternMeanChangedPct':round(100*statistics.mean(distinct),2) if distinct else 0,
          'distinctPatternMinChangedPct':round(100*min(distinct),2) if distinct else 0,
          'cardinal':pair_metrics([(1,0),(0,1)]),'diagonal':pair_metrics([(1,1),(-1,1)]),
          'lag':{str(k):pair_metrics([(k,0),(0,k),(k,k),(-k,k)]) for k in [2,3,4]}}
    return by_type

if __name__=='__main__':
    for arg in sys.argv[1:]:
        p=Path(arg)
        meta=json.load(open(p.with_suffix('.json')))
        print(p.name,json.dumps(metrics(Image.open(p),meta['grid']),indent=2))
