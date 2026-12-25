"""Independent OpenCV/NumPy audit of actual PNG bytes and candidate topology.

No imports from the renderer, no classifier, no data mutation. The verifier
uses reviewed declarations, protected region mask and strict residual to
reconstruct disconnected components via OpenCV 4-connected labels.
"""
import hashlib
import json
import sys
from pathlib import Path
import cv2
import numpy as np

root = Path(sys.argv[1] if len(sys.argv)>1 else "sample/reference-06-workflow/heldout-materials")
frozen_bytes=(root/"frozen-fixtures.json").read_bytes()
frozen=json.loads(frozen_bytes)
report=json.loads((root/"comparison-report.json").read_text())
assert hashlib.sha256(frozen_bytes).hexdigest()==report["frozenFixtureSha256"]
methods=["strict","discovery","reviewed","manualAdditionalMarkers","reviewedAtOldMarkerCap","blindAll"]
def read(slug,name):
    b=cv2.imread(str(root/f"{slug}-{name}.png"),cv2.IMREAD_UNCHANGED)
    assert b is not None and b.ndim==3 and b.shape[2]==4,(slug,name)
    return b
def mask(im):
    assert np.all((im[:,:,3]==0)|(im[:,:,3]==255))
    return im[:,:,3]==255
def metric(p,t):
    return {"tp":int((p&t).sum()),"fp":int((p&~t).sum()),"fn":int((~p&t).sum())}
def rgb_mask(source,swatches):
    rgb=cv2.cvtColor(source,cv2.COLOR_BGRA2RGBA)[:,:,:3]
    n=np.zeros(source.shape[:2],dtype=bool)
    for c in swatches:
        target=np.array([int(c[i:i+2],16) for i in (1,3,5)],dtype=np.uint8)
        n|=np.all(rgb==target,axis=2)
    return n

summaries=[]
for f,r in zip(frozen["rows"],report["results"],strict=True):
    slug=f["slug"]; assert slug==r["slug"]
    source=read(slug,"source")
    assert list(source.shape[:2][::-1])==f["dimensions"]
    assert hashlib.sha256((root/f"{slug}-source.png").read_bytes()).hexdigest()==f["sourceSha256"]
    assert np.array_equal(source,read(slug,"reviewed-asset"))
    protect=mask(read(slug,"protected-and-excluded"))
    opaque=mask(source)
    truths=[mask(read(slug,f"truth-{i}")) for i in range(len(f["parts"]))]
    assert [int(t.sum()) for t in truths]==f["truthPixels"]
    assert not any(np.any(t&protect) for t in truths)
    assert not np.any(np.sum(truths,axis=0)>1)
    predicted={}
    for name in methods:
        actual=[]
        for i,t in enumerate(truths):
            png=read(slug,f"{name}-part-{i}")
            p=mask(png)
            assert not np.any(p&protect)
            assert np.all(opaque[p])
            # Assignment is extraction not recolor: exact source BGRA in masks.
            assert np.array_equal(png[p],source[p])
            assert np.all(png[~p]==0)
            actual.append(p)
            m=metric(p,t)
            assert all(m[k]==r["metrics"][name]["parts"][i][k] for k in m)
        assert not np.any(np.sum(actual,axis=0)>1)
        predicted[name]=actual
    assert all(np.array_equal(a,b) for a,b in zip(predicted["strict"],predicted["discovery"]))
    declared=[set(p["allowedColors"]) for p in f["parts"]]
    shared=set.union(*(a&b for i,a in enumerate(declared) for j,b in enumerate(declared) if i<j))
    unassigned=opaque&~protect&~np.any(predicted["strict"],axis=0)
    seen_ids=set(); stats=[]
    for i,palette in enumerate(declared):
        eligible=unassigned&rgb_mask(source,palette-shared)
        n,labels,components,centroids=cv2.connectedComponentsWithStats(eligible.astype(np.uint8),connectivity=4)
        all_ids=set(range(1,n));selected=np.zeros_like(eligible);every=np.zeros_like(eligible)
        actual=[c for c in r["candidates"] if c["partIndex"]==i]
        assert len(actual)==n-1
        for c in actual:
            x,y=c["anchor"]["x"],c["anchor"]["y"]
            k=int(labels[y,x]);assert k in all_ids;all_ids.remove(k)
            island=labels==k
            cx,cy,w,h,pixels=components[k]
            assert c["bounds"]==dict(x=int(cx),y=int(cy),w=int(w),h=int(h))
            assert c["pixels"]==int(pixels)
            assert c["id"] not in seen_ids;seen_ids.add(c["id"])
            assert not np.any(island&every)
            every|=island
            if c["id"] in r["selectedIds"]:selected|=island
        assert not all_ids
        assert np.array_equal(every,eligible)
        assert np.array_equal(predicted["reviewed"][i],predicted["strict"][i]|selected)
        assert np.array_equal(predicted["blindAll"][i],predicted["strict"][i]|every)
        assert np.array_equal(predicted["reviewedAtOldMarkerCap"][i],predicted["manualAdditionalMarkers"][i])
        stats.append({"part":f["parts"][i]["name"],"candidateComponents":n-1,"eligibleResidualPixels":int(eligible.sum()),"selectedComponentPixels":int(selected.sum())})
    assert r["omittedCandidates"]==0
    sums={name:{k:sum(metric(p,t)[k] for p,t in zip(predicted[name],truths)) for k in ("tp","fp","fn")} for name in methods}
    for name,s in sums.items():
        assert all(s[k]==r["metrics"][name][k] for k in s)
    summaries.append({"slug":slug,"sourceAndDuplicateExact":True,"guardedPixelsNeverAssigned":True,"components":stats,**sums})

total={name:{k:sum(r[name][k] for r in summaries) for k in ("tp","fp","fn")} for name in methods}
assert all(total[name][k]==report["totals"][name][k] for name in methods for k in total[name])
result={"method":"Independent OpenCV BGRA PNG decode and connectedComponentsWithStats connectivity=4; NumPy exact source pixels, guard, disjoint assignment and metrics","numpy":np.__version__,"opencv":cv2.__version__,"assetFamilies":len(summaries),"componentCount":sum(c["candidateComponents"] for r in summaries for c in r["components"]),"totals":total,"families":summaries}
(root/"independent-python-proof.json").write_text(json.dumps(result,indent=2)+"\n")
print(json.dumps({k:v for k,v in result.items() if k!="families"},indent=2))
