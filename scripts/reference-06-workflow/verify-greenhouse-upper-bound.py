"""Independently audit known greenhouse oracle; no blind recognition claim."""
import hashlib,json,sys
from pathlib import Path
import cv2,numpy as np
src=Path("sample/reference-06-readiness/material-segmentation")
out=Path(sys.argv[1] if len(sys.argv)>1 else "sample/reference-06-workflow/greenhouse-upper-bound")
r=json.loads((out/"report.json").read_text())
old=next(x for x in json.loads((src/"report.json").read_text())["results"] if x["slug"]=="greenhouse")
assert r["sourceSha256"]==hashlib.sha256((src/"greenhouse-source.png").read_bytes()).hexdigest()
def read(path):
    im=cv2.imread(str(path),cv2.IMREAD_UNCHANGED)
    assert im is not None and im.ndim==3 and im.shape[2]==4
    return im
source=read(src/"greenhouse-source.png"); h,w=source.shape[:2]; rgba=cv2.cvtColor(source,cv2.COLOR_BGRA2RGBA)
def mask(image):
    assert np.all((image[:,:,3]==0)|(image[:,:,3]==255))
    return image[:,:,3]==255
def assign(path):
    im=read(path);m=mask(im)
    assert np.array_equal(im[m],source[m]);assert np.all(im[~m]==0)
    return m
truth=[mask(read(src/f"greenhouse-truth-{i}.png")) for i in range(2)]
strict=[assign(out/f"strict-part-{i}.png") for i in range(2)]
review=[assign(out/f"oracle-reviewed-part-{i}.png") for i in range(2)]
uncapped=[assign(out/f"oracle-uncapped-part-{i}.png") for i in range(2)]
declarations=[set(p["allowedColors"]) for p in old["markers"]]
shared=declarations[0]&declarations[1]; residual=mask(source)&~np.any(strict,axis=0)
components=[]
for i,palette in enumerate(declarations):
    match=np.zeros((h,w),dtype=bool)
    for c in palette-shared:
        rgb=np.array([int(c[x:x+2],16) for x in (1,3,5)])
        match|=np.all(rgba[:,:,:3]==rgb,axis=2)
    n,labels,stats,_=cv2.connectedComponentsWithStats((match&residual).astype(np.uint8),connectivity=4)
    for k in range(1,n):
        part=labels==k
        pixels=int(part.sum()); first=int(np.flatnonzero(part)[0]); target=int((truth[i]&part).sum())
        components.append((i,pixels,first,target,part))
components.sort(key=lambda c:(-c[1],c[2]))
assert len(components)==r["totalCandidates"]
assert r["candidatesListed"]==len(r["candidates"])==min(128,len(components))
assert r["omittedCandidates"]==len(components)-len(r["candidates"])
rec=[m.copy() for m in strict];allpure=[m.copy() for m in strict];omitted=0
for j,(i,pixels,first,target,part) in enumerate(components):
    q=r["componentTruth"][j]
    assert q["partIndex"]==i and q["pixels"]==pixels and q["target"]==target and q["pure"]==(target==pixels)
    assert q["anchor"]=={"x":first%w,"y":first//w}
    if target==pixels:allpure[i]|=part
    if j<len(r["candidates"]):
        c=r["candidates"][j]
        assert c["partIndex"]==i and c["pixels"]==pixels and c["anchor"]==q["anchor"]
        if c["id"] in r["selectedIds"]:
            assert target==pixels
            rec[i]|=part
    elif target==pixels:omitted+=pixels
assert omitted==r["omittedPurePixels"]
assert all(np.array_equal(a,b) for a,b in zip(rec,review))
assert all(np.array_equal(a,b) for a,b in zip(allpure,uncapped))
def metric(m,t):
    return dict(tp=int((m&t).sum()),fp=int((m&~t).sum()),fn=int((~m&t).sum()))
for name,actual in (("strict",strict),("oracleReviewed",review),("oracleUncapped",uncapped)):
    for a,t,m in zip(actual,truth,r["metrics"][name]):
        assert all(m[k]==v for k,v in metric(a,t).items())
for budget in r["reviewedBudgets"]:
    rec=[m.copy() for m in strict]
    for j,(i,pixels,first,target,part) in enumerate(components[:budget["reviewedCandidates"]]):
        if r["candidates"][j]["id"] in budget["ids"]:
            assert target==pixels; rec[i]|=part
    for a,t,m in zip(rec,truth,budget["metrics"]):
        assert all(m[k]==v for k,v in metric(a,t).items())
proof={"scope":"Known greenhouse only; truth-assisted oracle upper bound","numpy":np.__version__,"opencv":cv2.__version__,"components":len(components),"listed":r["candidatesListed"],"omittedPurePixels":omitted,
      "rankedReviewBudgets":r["reviewedBudgets"],"total":r["total"],"exactNativeMasks":True}
(out/"independent-python-proof.json").write_text(json.dumps(proof,indent=2)+"\n")
print(json.dumps({k:v for k,v in proof.items() if k!="rankedReviewBudgets"},indent=2))
