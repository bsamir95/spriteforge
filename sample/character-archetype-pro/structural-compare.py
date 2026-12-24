"""Measure actual exported native silhouette changes, not an art-quality score."""
import argparse, io, json, zipfile
from PIL import Image
from pathlib import Path
ap=argparse.ArgumentParser();ap.add_argument('baseline');ap.add_argument('out',type=Path);ap.add_argument('sets',nargs='+')
args=ap.parse_args()
def extract(path):
    with zipfile.ZipFile(path) as z:
        sheet=Image.open(io.BytesIO(z.read('sheet.png'))).convert('RGBA')
        m=json.loads(z.read('animations.json'))
    assert m['cell']==[32,32]
    results={}
    for c in m['clips']:
        fs=[]
        for idx in c['frames']:
            f=m['frames'][idx];x,y,w,h=f['rect']
            im=sheet.crop((x,y,x+w,y+h));a=im.getchannel('A')
            mask={i for i,v in enumerate(a.getdata()) if v}
            fs.append((mask,im, a.getbbox(),f['duration'], f['anchor']))
        results[(c['direction'],c['tag'].lower())]=fs
    return results
base=extract(args.baseline);report={}
for entry in args.sets:
    name,path=entry.split('=',1);other=extract(path)
    assert other.keys()==base.keys()
    res=[]
    for k,frames in base.items():
        assert len(other[k])==len(frames)
        for j,(a,b) in enumerate(zip(frames,other[k])):
            ma,ia,ba,da,aa=a;mb,ib,bb,db,ab=b
            assert (da,aa)==(db,ab)
            common=ma&mb;added=mb-ma;removed=ma-mb
            res.append({'direction':k[0],'tag':k[1],'position':j,'sourceBounds':ba,'newBounds':bb,'addedSilhouettePx':len(added),'removedSilhouettePx':len(removed),'intersectionOverUnion':round(len(common)/len(ma|mb),4)})
    idle=[x for x in res if x['tag']=='idle'];walk=[x for x in res if x['tag']=='walk']
    summary={'frames':len(res),'framesWithSilhouetteChange':sum(x['addedSilhouettePx']+x['removedSilhouettePx']>0 for x in res),'idleWithSilhouetteChange':sum(x['addedSilhouettePx']+x['removedSilhouettePx']>0 for x in idle),'idleMeanIoU':round(sum(x['intersectionOverUnion'] for x in idle)/len(idle),4),'walkMeanIoU':round(sum(x['intersectionOverUnion'] for x in walk)/len(walk),4)}
    report[name]={'summary':summary,'frames':res}
    print(name,summary)
args.out.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
