"""V3 research: six explicit materials, known unsupported pixels, group-balanced training.
The locked test is read for reporting only after model selection and calibration.
No runtime registration or automatic application.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import sys
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("OMP_NUM_THREADS", "1")
import cv2
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "plugins/python-analysis/material-model"))
from features import features, probabilities

CLASSES = ["wood", "stone", "vegetation", "cloth", "metal", "ceramic"]
REJECT = 6
OUTPUTS = CLASSES + ["out-of-scope"]
SEED = 9287
GATE = {"acceptedAccuracy": .85, "coverage": .4, "macroF1": .70, "acceptedRecallPerClass": .40,
        "unsupportedFalseAcceptanceMax": .10, "minHistoricalTrainFamiliesPerClass": 2,
        "minHistoricalTestFamiliesPerClass": 2}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def load(root):
    dataset = json.loads((root/"dataset.json").read_text())
    assert dataset["version"] == 3 and dataset["classes"] == CLASSES and dataset["outOfScopeLabel"] == 254
    rows, groups, images = [], {}, set()
    for item in dataset["examples"]:
        assert groups.setdefault(item["group"], item["split"]) == item["split"]
        raw = json.loads((root/item["file"]).read_text())
        h,w = raw["height"], raw["width"]
        assert 1<=h<=512 and 1<=w<=512
        rb, lb = base64.b64decode(raw["rgba"], validate=True), base64.b64decode(raw["labels"], validate=True)
        assert sha(rb)==item["rgbaSha256"] and sha(lb)==item["labelSha256"] and sha(rb) not in images
        images.add(sha(rb))
        rgba=np.frombuffer(rb,np.uint8).reshape(h,w,4)
        labels=np.frombuffer(lb,np.uint8).reshape(h,w).copy()
        assert np.isin(labels, [0,1,2,3,4,5,254,255]).all()
        labels[labels==254]=REJECT
        known=labels<=REJECT
        assert np.all(rgba[...,3][known]==255)
        rows.append((item,rgba,labels,features(rgba),known))
    return dataset,rows

def stack(rows,split):
    selected = [r for r in rows if r[0]["split"]==split]
    groups = np.concatenate([np.repeat(r[0]["group"], r[4].sum()) for r in selected])
    return np.concatenate([r[3][r[4]] for r in selected]), np.concatenate([r[2][r[4]] for r in selected]).astype(np.int64), groups

def metrics(y,p):
    """p==REJECT means withheld. y==REJECT is explicitly out-of-scope ground truth."""
    cm=np.zeros((7,7),np.int64)
    np.add.at(cm,(y,p),1)
    c=np.diag(cm[:6,:6]);support=cm[:6].sum(axis=1);actual=int(support.sum())
    # Precision denominator includes explicitly unsupported pixels falsely accepted.
    predicted=cm[:,:6].sum(axis=0);precision=c/np.maximum(predicted,1);recall=c/np.maximum(support,1)
    f1=2*precision*recall/np.maximum(precision+recall,1e-9)
    accepted=int(cm[:6,:6].sum());unsupported=int(cm[6].sum());false_accept=int(cm[6,:6].sum())
    return {"pixels":len(y),"materialPixels":actual,"coverage":accepted/max(actual,1),
            "acceptedAccuracy":int(c.sum())/max(accepted+false_accept,1),
            "rawMaterialAccuracy":int(c.sum())/max(actual,1),
            "macroF1":float(f1[support>0].mean()) if np.any(support) else 0.,
            "unsupportedPixels":unsupported,"unsupportedFalseAccepted":false_accept,
            "unsupportedFalseAcceptance":false_accept/unsupported if unsupported else None,
            "confusion":cm.tolist(),
            "perClass":{c:{"support":int(support[i]),"precision":float(precision[i]),"recall":float(recall[i]),"f1":float(f1[i])}
                        for i,c in enumerate(CLASSES)}}

def nearest_palette(xtrain,ytrain,x):
    # Identical colour-only retrieval, all seven labels including explicit reject.
    palette=np.rint(xtrain[:,:3]*255).astype(np.int16);unique,inv=np.unique(palette,axis=0,return_inverse=True)
    counts=np.zeros((len(unique),7),np.int64);np.add.at(counts,(inv,ytrain),1);labels=counts.argmax(axis=1)
    out=[]
    for i in range(0,len(x),512):
        rgb=x[i:i+512,:3]*255
        d=((rgb[:,None,:]-unique[None,:,:])**2).sum(axis=2);out.append(labels[d.argmin(axis=1)])
    return np.concatenate(out)

def train(x,y,groups,vx,vy):
    rng=np.random.default_rng(SEED)
    mean=x.mean(axis=0);scale=np.maximum(x.std(axis=0),.025)
    x=(x-mean)/scale;v=(vx-mean)/scale
    dims=[x.shape[1],64,32,7]
    W=[(rng.normal(size=(a,b))*np.sqrt(2/a)).astype(np.float32) for a,b in zip(dims,dims[1:])]
    B=[np.zeros(b,np.float32) for b in dims[1:]]
    params=[t for pair in zip(W,B) for t in pair];mom=[np.zeros_like(t) for t in params];var=[np.zeros_like(t) for t in params]
    step=0
    # Each label first samples a family uniformly rather than letting large tile fields dominate.
    strata=[[np.flatnonzero((y==i)&(groups==g)) for g in np.unique(groups[y==i])] for i in range(7)]
    assert all(strata)
    history=[];best=-1;best_model=None
    def forward(batch):
        acts=[batch]
        for j,(w,b) in enumerate(zip(W,B)):
            z=acts[-1]@w+b;acts.append(np.maximum(z,0) if j<2 else z)
        logits=acts[-1];p=np.exp(logits-logits.max(axis=1,keepdims=True));p/=p.sum(axis=1,keepdims=True)
        return acts,p
    for epoch in range(1,81):
        loss=0.
        for _ in range(24):
            samples=[]
            for buckets in strata:
                choices=rng.integers(0,len(buckets),size=96)
                samples.extend(rng.choice(buckets[g],size=int((choices==g).sum()),replace=True) for g in np.unique(choices))
            idx=np.concatenate(samples);rng.shuffle(idx)
            a,p=forward(x[idx]);target=y[idx]
            loss-=float(np.log(np.maximum(p[np.arange(len(idx)),target],1e-9)).mean())
            delta=p.copy();delta[np.arange(len(idx)),target]-=1;delta/=len(idx);grads=[]
            for j in range(2,-1,-1):
                grads[0:0]=[a[j].T@delta+1e-4*W[j],delta.sum(axis=0)]
                if j:delta=(delta@W[j].T)*(a[j]>0)
            step+=1
            for k,(param,g) in enumerate(zip(params,grads)):
                mom[k]=.9*mom[k]+.1*g;var[k]=.999*var[k]+.001*g*g
                param-=.0015*(mom[k]/(1-.9**step))/(np.sqrt(var[k]/(1-.999**step))+1e-8)
        _,vp=forward(v)
        val=metrics(vy,vp.argmax(axis=1))
        metric=val["macroF1"]-.20*(val["unsupportedFalseAcceptance"] or 0)
        history.append({"epoch":epoch,"trainLoss":round(loss/24,6),"validationMacroF1":round(val["macroF1"],6),"validationSelectionMetric":round(metric,6)})
        if metric>best:
            best=metric;best_model={"version":2,"featureVersion":1,"classes":CLASSES,"outputs":OUTPUTS,"seed":SEED,"epoch":epoch,
                "mean":mean.tolist(),"scale":scale.tolist(),"layers":[{"activation":"relu" if i<2 else "linear","weights":w.tolist(),"bias":b.tolist()} for i,(w,b) in enumerate(zip(W,B))]}
    return best_model,history

def selective(probs, threshold, margin):
    order=np.sort(probs,axis=1)
    pred=probs.argmax(axis=1)
    pred[(order[:,-1]<threshold)|((order[:,-1]-order[:,-2])<margin)]=REJECT
    return pred

def calibrate(vy,probs):
    candidates=[]
    for threshold in [.50,.55,.6,.65,.7,.75,.8,.85,.9,.95]:
        for margin in [.10,.20,.30]:
            m=metrics(vy,selective(probs,threshold,margin));candidates.append((threshold,margin,m))
    viable=[x for x in candidates if x[2]["coverage"]>=GATE["coverage"] and x[2]["acceptedAccuracy"]>=GATE["acceptedAccuracy"] and x[2]["unsupportedFalseAcceptance"]<=GATE["unsupportedFalseAcceptanceMax"]]
    if viable:
        return max(viable,key=lambda a:a[2]["coverage"]),True
    # Conservative validation fallback, not grounds for release. Rank precision over unsupported
    # false accepts and require minimum coverage merely to make the preview meaningful.
    nonempty=[x for x in candidates if x[2]["coverage"]>=.1]
    return max(nonempty or candidates,key=lambda a:(a[2]["acceptedAccuracy"]-.5*a[2]["unsupportedFalseAcceptance"],a[2]["coverage"])),False

COLORS=np.array([[184,122,66],[125,145,166],[75,184,89],[208,105,152],[97,178,216],[232,164,88],[91,94,105]],np.uint8)
def view_labels(labels):
    im=np.full((*labels.shape,3),[27,29,34],np.uint8)
    known=labels<=REJECT;im[known]=COLORS[labels[known]]
    return im

def board(rows,model,out):
    chosen=[r for r in rows if r[0]["split"]=="test"]
    column=max(200,max(r[1].shape[1]*3 for r in chosen)+16)
    width=column*3+12
    head=np.full((76,width,3),[27,29,34],np.uint8)
    cv2.putText(head,"V3 material research | production holdout distinct from diagnostic fixtures",(8,20),cv2.FONT_HERSHEY_SIMPLEX,.46,(245,245,245),1,cv2.LINE_AA)
    for i,c in enumerate(OUTPUTS):
        x=8+(i%4)*145;y=28+(i//4)*20;head[y:y+13,x:x+13]=COLORS[i]
        cv2.putText(head,c,(x+18,y+12),cv2.FONT_HERSHEY_SIMPLEX,.37,(245,245,245),1,cv2.LINE_AA)
    tiles=[head]
    for item,rgba,labels,f,known in chosen:
        pr=probabilities(f.reshape(-1,f.shape[-1]),model)
        pred=selective(pr,model["threshold"],model["margin"]).reshape(labels.shape).astype(np.uint8)
        # Predictions on unlabelled pixels are not judged here; report separately.
        pred[~known]=255
        bg=np.full(rgba.shape[:2]+(3,),[28,30,35],np.uint8);a=rgba[...,3:]/255.;orig=(rgba[...,:3]*a+bg*(1-a)).astype(np.uint8)
        imgs=[cv2.resize(x,None,fx=3,fy=3,interpolation=cv2.INTER_NEAREST) for x in (orig,view_labels(labels),view_labels(pred))]
        h=imgs[0].shape[0];row=np.full((h+55,width,3),[27,29,34],np.uint8)
        cv2.putText(row,item["name"][:70],(8,18),cv2.FONT_HERSHEY_SIMPLEX,.44,(240,240,240),1,cv2.LINE_AA)
        cv2.putText(row,item["evidenceKind"],(8,31),cv2.FONT_HERSHEY_SIMPLEX,.34,(175,175,175),1,cv2.LINE_AA)
        for i,im in enumerate(imgs):
            x=8+i*column;row[47:47+h,x:x+im.shape[1]]=im
            cv2.putText(row,["Original","Layer labels","Model / abstain"][i],(x,43),cv2.FONT_HERSHEY_SIMPLEX,.37,(215,215,215),1,cv2.LINE_AA)
        tiles.append(row)
    cv2.imwrite(str(out),cv2.cvtColor(np.vstack(tiles),cv2.COLOR_RGB2BGR))

def comparison_legacy(rows,model):
    # Same new production/fixture holdout, collapsed six labels to legacy four.
    y,p3,p2=[],[],[]
    old_model=json.loads(Path("sample/material-learning-pro/research-v2/weights.json").read_text())
    for r in rows:
        if r[0]["split"]!="test": continue
        m=r[2]<REJECT
        t=r[2][m].copy();t[t>=3]=3;y.extend(t.tolist())
        v=probabilities(r[3][m],model)
        a=selective(v,model["threshold"],model["margin"]);a[(a>=3)&(a<REJECT)]=3;a[a==REJECT]=4;p3.extend(a.tolist())
        v=probabilities(r[3][m],old_model);a=v.argmax(1);a[v.max(1)<old_model["threshold"]]=4;p2.extend(a.tolist())
    y=np.asarray(y);res={}
    for key,p in [("v2",p2),("v3",p3)]:
        p=np.asarray(p);keep=p<4;res[key]={"pixels":len(y),"coverage":float(keep.mean()),"acceptedAccuracy":float((y[keep]==p[keep]).mean()) if keep.any() else 0.}
    return res

def main():
    p=argparse.ArgumentParser()
    p.add_argument("dataset",type=Path);p.add_argument("out",type=Path);args=p.parse_args()
    args.out.mkdir(parents=True,exist_ok=False)
    dataset,rows=load(args.dataset)
    x,y,groups=stack(rows,"train");vx,vy,_=stack(rows,"validation")
    model,history=train(x,y,groups,vx,vy)
    (threshold,margin,val),calibrated=calibrate(vy,probabilities(vx,model))
    model.update(threshold=threshold,margin=margin,status="research-only")
    # Only now evaluate the locked test set.
    tx,ty,_=stack(rows,"test");tp=probabilities(tx,model)
    raw=metrics(ty,tp.argmax(1));test=metrics(ty,selective(tp,threshold,margin))
    baseline=metrics(ty,nearest_palette(x,y,tx))
    historic={}
    for split in ("train","validation","test"):
        historic[split]={c:len(set(r[0]["group"] for r in rows if r[0]["split"]==split and r[0]["evidenceKind"]=="historical-native" and r[0]["counts"][c])) for c in CLASSES}
    gateChecks={
        "validationCalibrated":calibrated,
        "acceptedAccuracy":test["acceptedAccuracy"]>=GATE["acceptedAccuracy"],
        "coverage":test["coverage"]>=GATE["coverage"],
        "macroF1":raw["macroF1"]>=GATE["macroF1"],
        "acceptedRecallPerClass":all(test["perClass"][c]["recall"]>=GATE["acceptedRecallPerClass"] for c in CLASSES),
        "unsupportedFalseAcceptance":test["unsupportedFalseAcceptance"]<=GATE["unsupportedFalseAcceptanceMax"],
        "historicalTrainSupport":min(historic["train"].values())>=GATE["minHistoricalTrainFamiliesPerClass"],
        "historicalTestSupport":min(historic["test"].values())>=GATE["minHistoricalTestFamiliesPerClass"],
    }
    if all(gateChecks.values()):model["status"]="review-candidate"
    weight=args.out/"weights.json";weight.write_text(json.dumps(model,separators=(",",":"))+"\n")
    separates={}
    per=[]
    for r in rows:
        item,rgba,labels,f,known=r
        if item["split"]!="test":continue
        pro=probabilities(f.reshape(-1,f.shape[-1]),model)
        pred=selective(pro,threshold,margin).reshape(labels.shape)
        a=(labels==255)&(rgba[...,3]==255)
        per.append({"group":item["group"],"name":item["name"],"evidenceKind":item["evidenceKind"],
            "metrics":metrics(labels[known],pred[known]),"unassessedOpaquePixels":int(a.sum()),"unassessedAcceptedPixels":int(np.count_nonzero(a&(pred<REJECT)))})
        separates.setdefault(item["evidenceKind"],[]).append((labels[known],pred[known]))
    slices={k:metrics(np.concatenate([r[0] for r in v]),np.concatenate([r[1] for r in v])) for k,v in separates.items()}
    report={"seed":SEED,"classes":CLASSES,"outputs":OUTPUTS,"gate":GATE,"gateChecks":gateChecks,"historicFamilySupport":historic,
      "samples":{s:{"images":len([r for r in rows if r[0]["split"]==s]),"families":len(set(r[0]["group"] for r in rows if r[0]["split"]==s)),
                    "materialPixels":int(sum((r[2]<REJECT).sum() for r in rows if r[0]["split"]==s)),"unsupportedPixels":int(sum((r[2]==REJECT).sum() for r in rows if r[0]["split"]==s))} for s in ("train","validation","test")},
      "bestEpoch":model["epoch"],"validationThreshold":threshold,"validationMargin":margin,"validationAccepted":val,
      "testRaw":raw,"testAccepted":test,"testNearestPalette":baseline,"testSlices":slices,"testByImage":per,
      "legacyCollapsedSameHoldout":comparison_legacy(rows,model),"status":model["status"],"history":history,"dataset":dataset,"weightsSha256":sha(weight.read_bytes())}
    (args.out/"evaluation.json").write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n")
    board(rows,model,args.out/"holdout.png")
    print(json.dumps({k:report[k] for k in ("samples","bestEpoch","validationThreshold","validationMargin","gateChecks","testRaw","testAccepted","testNearestPalette","legacyCollapsedSameHoldout","status")},indent=2))

if __name__=="__main__":
    main()
