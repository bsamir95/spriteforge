"""Source-only, bounded reference downsampling experiment. No native-grid inference.

Keep the reviewed 48px nearest silhouette and gold accents exactly. Select a
palette-constrained area-majority color only where >=55% of visible samples
agree. Otherwise retain the original center sample. This is NOT auto repair.
"""
from pathlib import Path
import sys,json,hashlib
from PIL import Image
import numpy as np

root=Path(sys.argv[1] if len(sys.argv)>1 else 'sample/pro-style-world-f/reference-fit')
profile=json.loads((root.parent/'style-profile.json').read_text())
palette=np.array([list(bytes.fromhex(c[1:])) for c in profile['style']['palette']],dtype=np.int32)
src=np.array(Image.open(root/'apiary-source.png').convert('RGBA'))
before=np.array(Image.open(root/'apiary-prepared.png').convert('RGBA'))
mask=src[:,:,3]>=128
ys,xs=np.where(mask);crop=src[ys.min():ys.max()+1,xs.min():xs.max()+1].copy()
h,w=crop.shape[:2];vis=crop[:,:,3]>=128
oh,ow=44,31; dx,dy=8,2
pixels=crop[:,:,:3][vis]; colors,inv=np.unique(pixels,axis=0,return_inverse=True)
mapped=np.empty(len(colors),dtype=np.int32)
for start in range(0,len(colors),8192):
    batch=colors[start:start+8192].astype(np.int32)
    mapped[start:start+len(batch)]=((batch[:,None,:]-palette[None,:,:])**2).sum(2).argmin(1)
ids=np.full((h,w),-1,dtype=np.int32);ids[vis]=mapped[inv]
out=before.copy();vote_count=abstain=protected=unchanged=0
pin={'cf874a','e2b765','f1cba0'}
for y in range(oh):
    for x in range(ow):
        if before[dy+y,dx+x,3]!=255:continue
        c=before[dy+y,dx+x,:3].tobytes().hex()
        block=ids[y*h//oh:(y+1)*h//oh,x*w//ow:(x+1)*w//ow]
        v=block[block>=0]
        if c in pin:protected+=1;continue
        if not len(v):abstain+=1;continue
        counts=np.bincount(v,minlength=len(palette));winner=counts.argmax()
        if counts[winner]/len(v)<.55:abstain+=1;continue
        choice=palette[winner].astype(np.uint8)
        if np.array_equal(choice,before[dy+y,dx+x,:3]):unchanged+=1;continue
        out[dy+y,dx+x,:3]=choice;vote_count+=1
assert np.array_equal(out[:,:,3],before[:,:,3])
assert int(np.count_nonzero(np.any(out!=before,axis=2)))==vote_count
def singleton_pixels(r):
    total=0
    for y,x in zip(*np.where(r[:,:,3]==255)):
        cell=r[y,x]; patch=r[max(0,y-1):y+2,max(0,x-1):x+2]
        total+=int(np.count_nonzero(np.all(patch==cell,axis=2))==1)
    return total
Image.fromarray(out).save(root/'apiary-vote-candidate.png')
board=Image.new('RGBA',(102,48));board.alpha_composite(Image.fromarray(before),(0,0));board.alpha_composite(Image.fromarray(out),(54,0))
board.resize((408,192),Image.Resampling.NEAREST).save(root/'apiary-vote-compare-4x.png')
report={'sourceSha256':hashlib.sha256((root/'apiary-source.png').read_bytes()).hexdigest(),'mode':'area palette-majority on reviewed resample cells, not grid restoration','changed':vote_count,'abstained':abstain,'pinnedGold':protected,'alreadyMajority':unchanged,'alphaExact':True,'isolated8NeighborPixels':{'nearest':singleton_pixels(before),'vote':singleton_pixels(out)},'artisticQualityAutomaticallyProven':False}
(root/'apiary-vote-proof.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
