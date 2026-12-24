"""Validation-only alternate research: two independent family witnesses.
Never reads V3 test image/label files; no fitted model or production registration.
"""
import argparse
import base64
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sys
os.environ.setdefault("OPENBLAS_NUM_THREADS","1")
os.environ.setdefault("OMP_NUM_THREADS","1")
import numpy as np
P=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("material_train_v3",P/"train-v3.py")
train=importlib.util.module_from_spec(spec);spec.loader.exec_module(train)
from features import features

CAP=24
MIN_FAMILIES=2
def sha(b):return hashlib.sha256(b).hexdigest()

def load_train_validation(root):
    dataset=json.loads((root/"dataset.json").read_text())
    assert dataset["version"]==3 and dataset["classes"]==train.CLASSES
    rows=[]
    for item in dataset["examples"]:
        if item["split"] not in ("train","validation"):continue  # no test raster read at all
        raw=json.loads((root/item["file"]).read_text())
        rb,lb=base64.b64decode(raw["rgba"],validate=True),base64.b64decode(raw["labels"],validate=True)
        assert sha(rb)==item["rgbaSha256"] and sha(lb)==item["labelSha256"]
        h,w=raw["height"],raw["width"];im=np.frombuffer(rb,np.uint8).reshape(h,w,4)
        y=np.frombuffer(lb,np.uint8).reshape(h,w).copy();y[y==254]=train.REJECT
        keep=y<=train.REJECT
        rows.append((item,features(im)[keep],y[keep].astype(np.int64)))
    return rows

def representative_points(x):
    # Training-only deterministic bounded farthest-point samples, actual
    # observed features rather than interpolated colours.
    x=np.unique(x,axis=0)
    if len(x)<=CAP:return x
    center=x.mean(axis=0);idx=int(((x-center)**2).sum(1).argmin());chosen=[idx]
    nearest=((x-x[idx])**2).sum(1)
    for _ in range(CAP-1):
        idx=int(nearest.argmax());chosen.append(idx)
        nearest=np.minimum(nearest,((x-x[idx])**2).sum(1))
    return x[chosen]

def fit(x,y,groups):
    mean=x.mean(0);scale=np.maximum(x.std(0),.025)
    x=np.clip((x-mean)/scale,-5,5).astype(np.float32)
    models={}
    for k in range(7):
        models[k]={g:representative_points(x[(groups==g)&(y==k)]) for g in sorted(set(groups[y==k]))}
    return mean,scale,models

def infer(x,mean,scale,models):
    x=np.clip((x-mean)/scale,-5,5).astype(np.float32)
    distances=np.full((len(x),7),np.inf,np.float32)
    for k,groups in models.items():
        if len(groups)<MIN_FAMILIES:continue
        by_family=[]
        for g,prots in groups.items():
            ds=[]
            p2=(prots*prots).sum(1)
            for i in range(0,len(x),512):
                p=x[i:i+512];d=np.maximum((p*p).sum(1,keepdims=True)+p2-2*p@prots.T,0)
                ds.append(d.min(1))
            by_family.append(np.concatenate(ds))
        # Second closest witness must be from another family.
        distances[:,k]=np.sort(np.stack(by_family,axis=1),axis=1)[:,MIN_FAMILIES-1]
    order=np.sort(distances,axis=1);best=order[:,0]
    margin=(order[:,1]-best)/np.maximum(order[:,1],1e-9)
    return distances.argmin(axis=1),best,margin

def main():
    p=argparse.ArgumentParser()
    p.add_argument("dataset",type=Path);p.add_argument("v3Evaluation",type=Path);p.add_argument("out",type=Path)
    args=p.parse_args()
    rows=load_train_validation(args.dataset)
    def stack(split):
        s=[r for r in rows if r[0]["split"]==split]
        return np.concatenate([r[1] for r in s]),np.concatenate([r[2] for r in s]),np.concatenate([np.repeat(r[0]["group"],len(r[2])) for r in s])
    x,y,g=stack("train");v,vy,_=stack("validation")
    mean,scale,models=fit(x,y,g)
    raw,distance,margin=infer(v,mean,scale,models)
    uncalibrated=train.metrics(vy,raw)
    candidates=[]
    for q in [.10,.25,.50,.75,1.0]:
        limit=float(np.quantile(distance,q))
        for minimum_margin in [.0,.10,.20,.30]:
            pred=raw.copy();pred[(distance>limit)|(margin<minimum_margin)]=train.REJECT
            candidates.append((limit,minimum_margin,train.metrics(vy,pred)))
    viable=[a for a in candidates if a[2]["coverage"]>=train.GATE["coverage"] and a[2]["acceptedAccuracy"]>=train.GATE["acceptedAccuracy"] and a[2]["unsupportedFalseAcceptance"]<=train.GATE["unsupportedFalseAcceptanceMax"]]
    best=max(viable,key=lambda a:a[2]["coverage"]) if viable else max([a for a in candidates if a[2]["coverage"]>=.1] or candidates,key=lambda a:(a[2]["acceptedAccuracy"]-.5*a[2]["unsupportedFalseAcceptance"],a[2]["coverage"]))
    prior=json.loads(args.v3Evaluation.read_text())["validationAccepted"]
    report={"scope":"validation-only alternative; no V3 test raster, labels or scores used for selection; no independent performance or production claim",
        "method":"normalized local features with bounded actual train points and second-nearest independent family witness",
        "familyMinimum":MIN_FAMILIES,"prototypeCapPerFamilyAndLabel":CAP,
        "trainFamilies":{train.OUTPUTS[k]:len(m) for k,m in models.items()},
        "ineligibleLabels":[train.OUTPUTS[k] for k,m in models.items() if len(m)<MIN_FAMILIES],
        "trainExamples":[r[0]["group"] for r in rows if r[0]["split"]=="train"],
        "validationExamples":[r[0]["group"] for r in rows if r[0]["split"]=="validation"],
        "uncalibratedValidation":uncalibrated,"chosenDistanceSquared":best[0],"chosenMargin":best[1],
        "selectedValidation":best[2],"calibrationPassed":bool(viable),"mlpV3SelectedValidation":prior,
        "status":"research-validation-only"}
    with args.out.open("x") as f:f.write(json.dumps(report,indent=2,ensure_ascii=False)+"\n")
    print(json.dumps({k:report[k] for k in ["trainFamilies","ineligibleLabels","selectedValidation","calibrationPassed","mlpV3SelectedValidation"]},indent=2))
if __name__=="__main__":main()
